import type { ProjectAnalysis } from "@patchscope/analyzer";
import type { DependencyGraph } from "@patchscope/dependency-graph";
import type { RiskReport } from "@patchscope/risk-engine";

export interface ReviewFinding {
  title: string;
  severity: "info" | "warning" | "error";
  filePath?: string;
  explanation: string;
  recommendation: string;
}
export interface ReviewInput {
  analysis: ProjectAnalysis;
  graph: DependencyGraph;
  risk: RiskReport;
  diff?: string;
}
export interface ReviewProvider {
  review(input: ReviewInput): Promise<ReviewFinding[]>;
}
export interface AnthropicReviewOptions {
  apiKey: string;
  model?: string;
  maxTokens?: number;
}

function buildPrompt(input: ReviewInput): string {
  const files = input.analysis.files.map((file) => ({
    file: file.filePath,
    diagnostics: file.diagnostics,
    imports: file.imports.map((item) => item.moduleSpecifier),
    exports: file.exports.map((item) => item.name),
    linesOfCode: file.linesOfCode
  }));
  return [
    "You are PatchScope, a careful senior software engineer performing a code review.",
    "Return ONLY valid JSON: an array of objects with title, severity (info|warning|error), filePath, explanation, recommendation.",
    "Report only actionable findings supported by the supplied data. Do not invent bugs.",
    `Risk report: ${JSON.stringify(input.risk)}`,
    `Dependency graph: ${JSON.stringify({ statistics: input.graph.statistics, cycles: input.graph.edges })}`,
    `Source analysis: ${JSON.stringify(files)}`,
    `Git diff:\n${input.diff ?? "(not supplied)"}`
  ].join("\n\n");
}

export class AnthropicReviewProvider implements ReviewProvider {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly maxTokens: number;
  constructor(options: AnthropicReviewOptions) {
    this.apiKey = options.apiKey;
    this.model = options.model ?? "claude-sonnet-4-5";
    this.maxTokens = options.maxTokens ?? 3000;
  }
  async review(input: ReviewInput): Promise<ReviewFinding[]> {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: this.maxTokens,
        messages: [{ role: "user", content: buildPrompt(input) }]
      })
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Anthropic API error (${response.status}): ${detail}`);
    }
    const payload = await response.json() as { content?: Array<{ type: string; text?: string }> };
    const text = payload.content?.filter((item) => item.type === "text").map((item) => item.text ?? "").join("\n") ?? "[]";
    const cleaned = text.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");
    const parsed: unknown = JSON.parse(cleaned);
    if (!Array.isArray(parsed)) throw new Error("AI review response was not a JSON array.");
    return parsed as ReviewFinding[];
  }
}