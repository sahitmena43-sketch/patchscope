
import { readFile } from "node:fs/promises";
import path from "node:path";
import ts from "typescript";

import type {
  SourceAnalysis,
  SourceClass,
  SourceDiagnostic,
  SourceExport,
  SourceFunction,
  SourceImport
} from "./types.js";

function getLanguage(filePath: string): SourceAnalysis["language"] {
  const extension = path.extname(filePath).toLowerCase();

  switch (extension) {
    case ".ts":
    case ".mts":
    case ".cts":
      return "typescript";

    case ".tsx":
      return "tsx";

    case ".jsx":
      return "jsx";

    default:
      return "javascript";
  }
}

function hasModifier(
  node: ts.Node,
  kind: ts.SyntaxKind
): boolean {
  if (!ts.canHaveModifiers(node)) {
    return false;
  }

  return (
    ts.getModifiers(node)?.some(
      (modifier) => modifier.kind === kind
    ) ?? false
  );
}

function getNodeLine(
  sourceFile: ts.SourceFile,
  node: ts.Node
): number {
  return (
    sourceFile.getLineAndCharacterOfPosition(
      node.getStart(sourceFile)
    ).line + 1
  );
}

function getExportKind(
  statement: ts.Statement
): SourceExport["kind"] {
  if (ts.isFunctionDeclaration(statement)) {
    return "function";
  }

  if (ts.isClassDeclaration(statement)) {
    return "class";
  }

  if (ts.isVariableStatement(statement)) {
    return "variable";
  }

  if (ts.isTypeAliasDeclaration(statement)) {
    return "type";
  }

  if (ts.isInterfaceDeclaration(statement)) {
    return "interface";
  }

  return "unknown";
}

function getVariableFunction(
  declaration: ts.VariableDeclaration
): boolean {
  return (
    !!declaration.initializer &&
    (
      ts.isArrowFunction(declaration.initializer) ||
      ts.isFunctionExpression(declaration.initializer)
    )
  );
}

function getImports(
  sourceFile: ts.SourceFile
): SourceImport[] {
  const imports: SourceImport[] = [];

  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement)) {
      continue;
    }

    if (!ts.isStringLiteral(statement.moduleSpecifier)) {
      continue;
    }

    const clause = statement.importClause;

    const namedImports: string[] = [];
    let defaultImport: string | undefined;
    let namespaceImport: string | undefined;

    if (clause) {
      defaultImport = clause.name?.text;

      const bindings = clause.namedBindings;

      if (bindings && ts.isNamespaceImport(bindings)) {
        namespaceImport = bindings.name.text;
      }

      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) {
          namedImports.push(
            element.propertyName?.text ?? element.name.text
          );
        }
      }
    }

    imports.push({
      moduleSpecifier: statement.moduleSpecifier.text,
      namedImports,
      defaultImport,
      namespaceImport,
      isTypeOnly: clause?.isTypeOnly ?? false
    });
  }

  return imports;
}

function getExports(
  sourceFile: ts.SourceFile
): SourceExport[] {
  const exports: SourceExport[] = [];

  for (const statement of sourceFile.statements) {
    if (!hasModifier(statement, ts.SyntaxKind.ExportKeyword)) {
      continue;
    }

    const kind = getExportKind(statement);

    if (
      ts.isFunctionDeclaration(statement) ||
      ts.isClassDeclaration(statement) ||
      ts.isInterfaceDeclaration(statement) ||
      ts.isTypeAliasDeclaration(statement)
    ) {
      if (statement.name) {
        exports.push({
          name: statement.name.text,
          kind
        });
      }

      continue;
    }

    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) {
          exports.push({
            name: declaration.name.text,
            kind
          });
        }
      }
    }
  }

  return exports;
}

function getFunctions(
  sourceFile: ts.SourceFile
): SourceFunction[] {
  const functions: SourceFunction[] = [];

  function visit(node: ts.Node): void {
    if (ts.isFunctionDeclaration(node)) {
      functions.push({
        name: node.name?.text ?? "<anonymous>",
        line: getNodeLine(sourceFile, node),
        isAsync: hasModifier(node, ts.SyntaxKind.AsyncKeyword),
        isExported: hasModifier(node, ts.SyntaxKind.ExportKeyword),
        isDefaultExport: hasModifier(
          node,
          ts.SyntaxKind.DefaultKeyword
        )
      });
    }

    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      getVariableFunction(node)
    ) {
      const parent = node.parent.parent;
      const isExported =
        ts.isVariableStatement(parent) &&
        hasModifier(parent, ts.SyntaxKind.ExportKeyword);

      functions.push({
        name: node.name.text,
        line: getNodeLine(sourceFile, node),
        isAsync:
          !!node.initializer &&
          (
            ts.isArrowFunction(node.initializer) ||
            ts.isFunctionExpression(node.initializer)
          ) &&
          hasModifier(
            node.initializer,
            ts.SyntaxKind.AsyncKeyword
          ),
        isExported,
        isDefaultExport: false
      });
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);

  return functions;
}

function getClasses(
  sourceFile: ts.SourceFile
): SourceClass[] {
  const classes: SourceClass[] = [];

  function visit(node: ts.Node): void {
    if (ts.isClassDeclaration(node)) {
      const methods = node.members
        .filter(ts.isMethodDeclaration)
        .map((method) =>
          method.name.getText(sourceFile)
        );

      classes.push({
        name: node.name?.text ?? "<anonymous>",
        line: getNodeLine(sourceFile, node),
        isExported: hasModifier(
          node,
          ts.SyntaxKind.ExportKeyword
        ),
        methods
      });
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);

  return classes;
}

function getDiagnostics(
  sourceFile: ts.SourceFile
): SourceDiagnostic[] {
  const parseDiagnostics = (sourceFile as ts.SourceFile & {
    parseDiagnostics: readonly ts.Diagnostic[];
  }).parseDiagnostics;

  return parseDiagnostics.map((diagnostic) => {
    const message = ts.flattenDiagnosticMessageText(
      diagnostic.messageText,
      "\n"
    );

    if (diagnostic.start === undefined) {
      return {
        code: diagnostic.code,
        message
      };
    }

    const position =
      sourceFile.getLineAndCharacterOfPosition(
        diagnostic.start
      );

    return {
      code: diagnostic.code,
      message,
      line: position.line + 1,
      column: position.character + 1
    };
  });
}

export function analyzeSourceText(
  filePath: string,
  content: string
): SourceAnalysis {
  const extension = path.extname(filePath).toLowerCase();

  const scriptKind =
    extension === ".tsx"
      ? ts.ScriptKind.TSX
      : extension === ".jsx"
        ? ts.ScriptKind.JSX
        : extension === ".js" ||
            extension === ".mjs" ||
            extension === ".cjs"
          ? ts.ScriptKind.JS
          : ts.ScriptKind.TS;

  const sourceFile = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    scriptKind
  );

  const diagnostics = getDiagnostics(sourceFile);

  return {
    filePath,
    language: getLanguage(filePath),
    imports: getImports(sourceFile),
    exports: getExports(sourceFile),
    functions: getFunctions(sourceFile),
    classes: getClasses(sourceFile),
    diagnostics,
    linesOfCode: content
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0).length,
    hasErrors: diagnostics.length > 0
  };
}

export async function analyzeFile(
  filePath: string
): Promise<SourceAnalysis> {
  const absolutePath = path.resolve(filePath);
  const content = await readFile(absolutePath, "utf8");

  return analyzeSourceText(absolutePath, content);
}
