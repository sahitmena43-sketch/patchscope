import path from "node:path";
import type { SourceAnalysis, SourceClass, SourceExport, SourceFunction, SourceImport, SourceLanguage, SourceDiagnostic } from "./types.js";

const EXTENSION_LANGUAGE: Record<string, SourceLanguage> = {
  ".py": "python", ".pyw": "python", ".css": "css", ".scss": "css", ".sass": "css", ".less": "css",
  ".html": "html", ".htm": "html", ".cs": "csharp", ".cpp": "cpp", ".cc": "cpp", ".cxx": "cpp", ".hpp": "cpp", ".h": "cpp",
  ".java": "java", ".json": "json", ".jsonc": "json", ".xml": "xml", ".yaml": "yaml", ".yml": "yaml",
  ".sql": "sql", ".go": "go", ".rs": "rust", ".php": "php", ".rb": "ruby", ".kt": "kotlin", ".kts": "kotlin",
  ".swift": "swift", ".sh": "shell", ".bash": "shell", ".md": "markdown"
};

export function languageForPath(filePath: string): SourceLanguage | null {
  return EXTENSION_LANGUAGE[path.extname(filePath).toLowerCase()] ?? null;
}

function uniqueImports(items: SourceImport[]): SourceImport[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.moduleSpecifier;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function analyzeAdditionalLanguage(filePath: string, content: string): SourceAnalysis {
  const language = languageForPath(filePath) ?? "text";
  const imports: SourceImport[] = [];
  const exports: SourceExport[] = [];
  const functions: SourceFunction[] = [];
  const classes: SourceClass[] = [];
  const diagnostics: SourceDiagnostic[] = [];
  const lines = content.split(/\r?\n/);

  const addImport = (specifier: string) => {
    if (specifier && !specifier.startsWith("#")) imports.push({ moduleSpecifier: specifier, namedImports: [], isTypeOnly: false });
  };

  if (language === "python") {
    lines.forEach((line) => {
      let match = line.match(/^\s*from\s+([.\w]+)\s+import\s+/);
      if (match) addImport(match[1]!);
      match = line.match(/^\s*import\s+([.\w]+)/);
      if (match) addImport(match[1]!);
    });
  } else if (language === "java") {
    for (const match of content.matchAll(/^\s*import\s+(?:static\s+)?([\w.*]+)\s*;/gm)) addImport(match[1]!);
  } else if (language === "csharp") {
    for (const match of content.matchAll(/^\s*using\s+([\w.]+)\s*;/gm)) addImport(match[1]!);
  } else if (language === "cpp") {
    for (const match of content.matchAll(/^\s*#\s*include\s*[<"]([^>"]+)[>"]/gm)) addImport(match[1]!);
  } else if (language === "css") {
    for (const match of content.matchAll(/@import\s+(?:url\()?["']?([^"')\s;]+)["']?\)?/g)) addImport(match[1]!);
  } else if (language === "html") {
    for (const match of content.matchAll(/(?:src|href)\s*=\s*["']([^"'#]+)["']/gi)) {
      const value = match[1]!;
      if (!/^(?:https?:|data:|mailto:|javascript:)/i.test(value)) addImport(value.split(/[?#]/)[0]!);
    }
  } else if (language === "go") {
    for (const match of content.matchAll(/^\s*import\s+(?:\w+\s+)?["']([^"']+)["']/gm)) addImport(match[1]!);
    for (const match of content.matchAll(/^\s*"([^"]+)"\s*$/gm)) addImport(match[1]!);
  } else if (language === "rust") {
    for (const match of content.matchAll(/^\s*(?:pub\s+)?use\s+([\w:]+)(?:::\{[^}]*\})?\s*;/gm)) addImport(match[1]!);
    for (const match of content.matchAll(/^\s*mod\s+(\w+)\s*;/gm)) addImport(match[1]!);
  } else if (language === "php") {
    for (const match of content.matchAll(/^\s*(?:use|require|include)(?:_once)?\s*(?:\(?\s*)?["']?([^"';)]+)["']?/gm)) addImport(match[1]!);
  } else if (language === "ruby") {
    for (const match of content.matchAll(/^\s*require(?:_relative)?\s+["']([^"']+)["']/gm)) addImport(match[1]!);
  } else if (language === "kotlin") {
    for (const match of content.matchAll(/^\s*import\s+([\w.*]+)/gm)) addImport(match[1]!);
  } else if (language === "swift") {
    for (const match of content.matchAll(/^\s*import\s+([\w]+)/gm)) addImport(match[1]!);
  } else if (language === "shell") {
    for (const match of content.matchAll(/^\s*(?:source|\.)\s+["']?([^"'\s;]+)/gm)) addImport(match[1]!);
  }

  const functionPatterns: RegExp[] = language === "python"
    ? [/^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/]
    : language === "go"
      ? [/^\s*func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)\s*\(/]
      : language === "rust"
        ? [/^\s*(?:pub\s+)?(?:async\s+)?fn\s+([A-Za-z_]\w*)\s*[<(]/]
        : language === "php"
          ? [/^\s*(?:public|protected|private|static|final|abstract|\s)*function\s+&?\s*([A-Za-z_]\w*)\s*\(/]
          : language === "ruby"
            ? [/^\s*def\s+([A-Za-z_]\w*[!?=]?)\b/]
            : language === "shell"
              ? [/^\s*function\s+([A-Za-z_]\w*)|^\s*([A-Za-z_]\w*)\s*\(\s*\)\s*\{/]
              : language === "json" || language === "yaml" || language === "xml" || language === "html" || language === "css" || language === "markdown"
                ? []
                : [/^\s*(?:(?:public|private|protected|static|virtual|override|async|final|inline|export)\s+)*(?:[\w:<>,*&\[\]?]+\s+)+([A-Za-z_]\w*)\s*\([^;]*\)\s*(?:\{|=>)/];

  lines.forEach((line, index) => {
    for (const pattern of functionPatterns) {
      const match = line.match(pattern);
      const name = match?.[1] ?? match?.[2];
      if (name && !["if", "for", "while", "switch", "catch"].includes(name)) {
        functions.push({ name, line: index + 1, isAsync: /\basync\b/.test(line), isExported: /\b(?:export|public|pub)\b/.test(line), isDefaultExport: false });
        break;
      }
    }
  });

  const classPattern = language === "python"
    ? /^\s*class\s+([A-Za-z_]\w*)/
    : /^\s*(?:(?:public|private|protected|abstract|sealed|static|export)\s+)*(?:class|struct|interface|enum)\s+([A-Za-z_]\w*)/;
  lines.forEach((line, index) => {
    const match = line.match(classPattern);
    if (match?.[1]) classes.push({ name: match[1], line: index + 1, isExported: /\b(?:export|public|pub)\b/.test(line), methods: [] });
  });

  if (language === "json" || language === "jsonc") {
    try {
      JSON.parse(content.replace(/^\uFEFF/, ""));
      const parsed: unknown = JSON.parse(content.replace(/^\uFEFF/, ""));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const key of Object.keys(parsed)) exports.push({ name: key, kind: "variable" });
      }
    } catch (error) {
      diagnostics.push({ code: 1, message: error instanceof Error ? error.message : "Invalid JSON" });
    }
  }

  const loc = lines.filter((line) => line.trim().length > 0).length;
  return {
    filePath,
    language,
    imports: uniqueImports(imports),
    exports,
    functions,
    classes,
    diagnostics,
    linesOfCode: loc,
    hasErrors: diagnostics.length > 0
  };
}
