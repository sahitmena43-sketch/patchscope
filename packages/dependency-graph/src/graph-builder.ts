import path from "node:path";
import type { ProjectAnalysis, SourceImport } from "@patchscope/analyzer";
import { resolveImportPath } from "./path-resolver.js";
import type { DependencyEdge, DependencyGraph, DependencyNode, GraphBuildOptions, UnresolvedImport } from "./types.js";

function toId(rootDir: string, filePath: string): string {
  return path.relative(rootDir, filePath).split(path.sep).join("/");
}

export function buildDependencyGraph(
  analysis: ProjectAnalysis,
  options: GraphBuildOptions = {}
): DependencyGraph {
  const rootDir = path.resolve(analysis.rootDir);
  const nodes: DependencyNode[] = [];
  const edges: DependencyEdge[] = [];
  const unresolvedImports: UnresolvedImport[] = [];
  const externalImports = new Set<string>();
  const knownFiles = new Map<string, string>();

  for (const file of analysis.files) {
    const absolute = path.resolve(file.filePath);
    knownFiles.set(absolute, toId(rootDir, absolute));
    nodes.push({
      id: toId(rootDir, absolute),
      filePath: absolute,
      language: file.language,
      imports: file.imports.length,
      exports: file.exports.length,
      linesOfCode: file.linesOfCode
    });
  }

  for (const file of analysis.files) {
    const from = toId(rootDir, file.filePath);
    for (const imported of file.imports as SourceImport[]) {
      const resolved = resolveImportPath(file.filePath, imported.moduleSpecifier, options.resolveExtensions);
      if (!resolved.resolvedPath) {
        if (resolved.reason === "external-or-alias-import") {
          externalImports.add(imported.moduleSpecifier);
        } else {
          unresolvedImports.push({ from, specifier: imported.moduleSpecifier, reason: resolved.reason });
        }
        continue;
      }
      const target = knownFiles.get(resolved.resolvedPath);
      if (!target) {
        unresolvedImports.push({ from, specifier: imported.moduleSpecifier, reason: "resolved-file-not-in-analysis" });
        continue;
      }
      edges.push({ from, to: target, importedAs: imported.moduleSpecifier });
    }
  }

  const hasDependencies = new Set(edges.map((edge) => edge.from));
  const hasDependents = new Set(edges.map((edge) => edge.to));
  return {
    rootDir, nodes, edges, unresolvedImports, externalImports: [...externalImports].sort(),
    statistics: {
      totalFiles: nodes.length,
      totalEdges: edges.length,
      totalUnresolvedImports: unresolvedImports.length,
      totalExternalImports: externalImports.size,
      filesWithoutDependencies: nodes.filter((node) => !hasDependencies.has(node.id)).length,
      filesWithoutDependents: nodes.filter((node) => !hasDependents.has(node.id)).length
    }
  };
}