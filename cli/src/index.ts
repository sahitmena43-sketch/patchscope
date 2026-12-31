#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import path from "node:path";
import { analyzeProject } from "@patchscope/analyzer";
import { buildDependencyGraph, analyzeChangeImpact, detectDependencyCycles } from "@patchscope/dependency-graph";
import { scoreChangedFiles } from "@patchscope/risk-engine";
import { AnthropicReviewProvider } from "@patchscope/ai-review";

function usage(): void {
  console.log(`PatchScope 0.1.0
Usage:
  patchscope analyze [directory] [--json]
  patchscope impact <file> [directory] [--json]
  patchscope risk <file...> [--json]
  patchscope report <changed-file...> [--json]
  patchscope review [--base <git-ref>] [--json]

AI review requires ANTHROPIC_API_KEY.
`);
}

function gitOutput(args: string[], cwd: string): string {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args.shift();
  if (!command || command === "help" || command === "--help") return usage();

  const json = args.includes("--json");
  const baseIndex = args.indexOf("--base");
  const baseRef = baseIndex >= 0 ? args[baseIndex + 1] : undefined;
  const positional = args.filter((arg, index) =>
    arg !== "--json" && arg !== "--base" && (baseIndex < 0 || index !== baseIndex + 1) && !arg.startsWith("--")
  );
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
    if (!positional.length) throw new Error("Please provide at least one changed file.");
    const result = scoreChangedFiles(analysis, graph, positional);
    console.log(json ? JSON.stringify(result, null, 2) : `${result.summary}\n${result.files.map((file) => `${file.level.toUpperCase()} ${file.score}/100  ${file.filePath}`).join("\n")}`);
    return;
  }

  if (command === "report") {
    if (!positional.length) throw new Error("Please provide at least one changed file.");
    const risk = scoreChangedFiles(analysis, graph, positional);
    const result = {
      analysis,
      graph,
      cycles: detectDependencyCycles(graph),
      ...risk
    };
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (command === "review") {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error("ANTHROPIC_API_KEY is required for AI review.");
    const base = baseRef ?? "HEAD~1";
    const changedFiles = positional.length
      ? positional
      : gitOutput(["diff", "--name-only", `${base}...HEAD`], root).split("\n").filter(Boolean);
    if (!changedFiles.length) throw new Error("No changed files found for review.");
    const diff = gitOutput(["diff", "--no-ext-diff", "--unified=3", `${base}...HEAD`, "--", ...changedFiles], root);
    const risk = scoreChangedFiles(analysis, graph, changedFiles);
    const provider = new AnthropicReviewProvider({ apiKey });
    const findings = await provider.review({ analysis, graph, risk, diff });
    const result = { base, changedFiles, risk, findings };
    console.log(json ? JSON.stringify(result, null, 2) : [
      `PatchScope AI review (${findings.length} finding(s))`,
      ...findings.map((finding) => `[${finding.severity.toUpperCase()}] ${finding.title}\n${finding.filePath ?? "Project"}: ${finding.explanation}\nRecommendation: ${finding.recommendation}`)
    ].join("\n\n"));
    return;
  }

  usage();
  process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});