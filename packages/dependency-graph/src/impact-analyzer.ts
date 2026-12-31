import path from "node:path";
import type { DependencyGraph, ImpactResult } from "./types.js";

function normalizeChangedFile(rootDir: string, changedFile: string): string {
  const absolute = path.isAbsolute(changedFile) ? changedFile : path.resolve(rootDir, changedFile);
  return path.relative(rootDir, absolute).split(path.sep).join("/");
}

export function analyzeChangeImpact(graph: DependencyGraph, changedFile: string): ImpactResult {
  const changedId = normalizeChangedFile(graph.rootDir, changedFile);
  const reverse = new Map<string, string[]>();
  for (const edge of graph.edges) {
    const dependents = reverse.get(edge.to) ?? [];
    dependents.push(edge.from);
    reverse.set(edge.to, dependents);
  }

  const visited = new Set<string>();
  const queue = [...(reverse.get(changedId) ?? [])];
  const directDependents = [...new Set(queue)].sort();
  while (queue.length) {
    const current = queue.shift()!;
    if (visited.has(current) || current === changedId) continue;
    visited.add(current);
    for (const dependent of reverse.get(current) ?? []) {
      if (!visited.has(dependent)) queue.push(dependent);
    }
  }
  return {
    changedFile: changedId,
    directDependents,
    affectedFiles: [...visited].sort(),
    totalAffected: visited.size
  };
}