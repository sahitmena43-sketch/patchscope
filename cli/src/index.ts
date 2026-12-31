#!/usr/bin/env node
import path from "node:path";
import { analyzeProject } from "@patchscope/analyzer";
import { buildDependencyGraph, analyzeChangeImpact, detectDependencyCycles } from "@patchscope/dependency-graph";
import { scoreChangedFiles } from "@patchscope/risk-engine";

function usage(): void {
  console.log(`PatchScope 0.1.0
Usage:
  patchscope analyze [directory] [--json]
  patchscope impact <file> [directory]
  patchscope risk <file...> [--root directory]
`);
}
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args.shift();
  if (!command || command === "help" || command === "--help") return usage();
  const json = args.includes("--json");
  const positional = args.filter((arg) => !arg.startsWith("--"));
  const root = path.resolve(command === "analyze" ? positional[0] ?? "." : command === "impact" ? positional[1] ?? "." : ".");
  const analysis = await analyzeProject(root);
  const graph = buildDependencyGraph(analysis);

  if (command === "analyze") {
    const result = { analysis, graph, cycles: detectDependencyCycles(graph) };
    console.log(json ? JSON.stringify(result, null, 2) : [
      `PatchScope analysis: ${root}`,
      `Files: ${analysis.analyzedFiles}`,
      `Imports: ${graph.statistics.totalEdges}`,
      `External imports: ${graph.statistics.totalExternalImports}`,
      `Unresolved imports: ${graph.statistics.totalUnresolvedImports}`,
      `Dependency cycles: ${result.cycles.length}`
    ].join("\n"));
    return;
  }
  if (command === "impact") {
    const changed = positional[0];
    if (!changed) throw new Error("Please provide the changed file path.");
    const result = analyzeChangeImpact(graph, changed);
    console.log(json ? JSON.stringify(result, null, 2) : `Change impact for ${result.changedFile}:\n${result.affectedFiles.length ? result.affectedFiles.map((file) => `  • ${file}`).join("\n") : "  No dependent files found."}`);
    return;
  }
  if (command === "risk") {
    const changed = positional;
    if (!changed.length) throw new Error("Please provide at least one changed file.");
    const result = scoreChangedFiles(analysis, graph, changed);
    console.log(json ? JSON.stringify(result, null, 2) : `${result.summary}\n${result.files.map((file) => `${file.level.toUpperCase()} ${file.score}/100  ${file.filePath}`).join("\n")}`);
    return;
  }
  usage();
  process.exitCode = 1;
}
main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});