import path from "node:path";
import type { ProjectAnalysis, SourceImport } from "@patchscope/analyzer";
import type { DependencyEdge, DependencyGraph, DependencyNode, GraphBuildOptions, UnresolvedImport } from "./types.js";

const DEFAULT_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs"];

function toId(rootDir: string, filePath: string): string {
  return path.relative(rootDir, filePath).split(path.sep).join("/");
}

function findKnownTarget(
  importerPath: string,
  specifier: string,
  knownFiles: Map<string, string>,
  extensions: string[]
): string | undefined {
  const base = path.resolve(path.dirname(importerPath), specifier);
  const candidates = [
    base,
    ...extensions.map((extension) => base + extension),
    ...extensions.map((extension) => path.join(base, "index" + extension))
  ];
  for (const candidate of candidates) {
    const match = knownFiles.get(path.resolve(candidate));
    if (match) return match;
  }
  return undefined;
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
  const extensions = options.resolveExtensions ?? DEFAULT_EXTENSIONS;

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
      if (!imported.moduleSpecifier.startsWith(".")) {
        externalImports.add(imported.moduleSpecifier);
        continue;
      }
      const target = findKnownTarget(file.filePath, imported.moduleSpecifier, knownFiles, extensions);
      if (!target) {
        unresolvedImports.push({
          from,
          specifier: imported.moduleSpecifier,
          reason: "relative-file-not-found-or-not-analyzed"
        });
        continue;
      }
      edges.push({ from, to: target, importedAs: imported.moduleSpecifier });
    }
  }

  const hasDependencies = new Set(edges.map((edge) => edge.from));
  const hasDependents = new Set(edges.map((edge) => edge.to));
  return {
    rootDir,
    nodes,
    edges,
    unresolvedImports,
    externalImports: [...externalImports].sort(),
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