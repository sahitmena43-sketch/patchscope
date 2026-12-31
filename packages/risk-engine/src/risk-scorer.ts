import type { ProjectAnalysis } from "@patchscope/analyzer";
import { analyzeChangeImpact } from "@patchscope/dependency-graph";
import type { DependencyGraph } from "@patchscope/dependency-graph";
import type { RiskLevel, RiskFactor, FileRisk, RiskReport } from "./types.js";

function levelFor(score: number): RiskLevel {
  if (score >= 80) return "critical";
  if (score >= 60) return "high";
  if (score >= 30) return "medium";
  return "low";
}
function clamp(score: number): number { return Math.max(0, Math.min(100, Math.round(score))); }

export function scoreChangedFiles(
  analysis: ProjectAnalysis,
  graph: DependencyGraph,
  changedFiles: string[]
): RiskReport {
  const sourceByPath = new Map(analysis.files.map((file) => [
    file.filePath.replaceAll("\\", "/").replace(analysis.rootDir.replaceAll("\\", "/") + "/", ""),
    file
  ]));
  const fileRisks: FileRisk[] = changedFiles.map((filePath) => {
    const normalized = filePath.replaceAll("\\", "/").replace(/^\.\//, "");
    const source = sourceByPath.get(normalized);
    const impact = analyzeChangeImpact(graph, normalized);
    const factors: RiskFactor[] = [];
    const add = (name: string, points: number, description: string) => {
      if (points > 0) factors.push({ name, points, description });
    };
    add("dependency-impact", Math.min(35, impact.totalAffected * 5), `${impact.totalAffected} dependent file(s) may be affected.`);
    add("syntax-diagnostics", source?.hasErrors ? 35 : 0, "The changed file contains parser diagnostics.");
    add("large-file", (source?.linesOfCode ?? 0) > 500 ? 15 : (source?.linesOfCode ?? 0) > 250 ? 8 : 0, "Large files are harder to review safely.");
    const exported = source?.exports.length ?? 0;
    add("public-api", exported > 10 ? 15 : exported > 0 ? 5 : 0, `${exported} export(s) are exposed by this file.`);
    const score = clamp(factors.reduce((sum, factor) => sum + factor.points, 0));
    return { filePath: normalized, score, level: levelFor(score), factors, affectedFiles: impact.totalAffected };
  });

  const total = fileRisks.length ? clamp(fileRisks.reduce((sum, file) => sum + file.score, 0) / fileRisks.length) : 0;
  const factors = fileRisks.flatMap((file) => file.factors);
  const level = levelFor(total);
  return {
    score: total, level,
    summary: fileRisks.length
      ? `Analyzed ${fileRisks.length} changed file(s). Overall change risk is ${level} (${total}/100).`
      : "No changed files were supplied, so no change risk was calculated.",
    files: fileRisks.sort((a, b) => b.score - a.score),
    factors,
    generatedAt: new Date().toISOString()
  };
}