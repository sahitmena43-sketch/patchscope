import { describe, expect, it } from "vitest";
import { buildDependencyGraph } from "@patchscope/dependency-graph";
import type { ProjectAnalysis } from "@patchscope/analyzer";
import { scoreChangedFiles } from "./risk-scorer.js";

const analysis: ProjectAnalysis = {
  rootDir: "/project",
  analyzedFiles: 2,
  failedFiles: 0,
  timestamp: new Date(0).toISOString(),
  totalImports: 1,
  totalFunctions: 0,
  totalClasses: 0,
  totalLinesOfCode: 2,
  files: [
    {
      filePath: "/project/consumer.ts",
      language: "typescript",
      imports: [{ moduleSpecifier: "./service", namedImports: [], isTypeOnly: false }],
      exports: [],
      functions: [],
      classes: [],
      diagnostics: [],
      linesOfCode: 1,
      hasErrors: false
    },
    {
      filePath: "/project/service.ts",
      language: "typescript",
      imports: [],
      exports: [{ name: "getService", kind: "function" }],
      functions: [],
      classes: [],
      diagnostics: [],
      linesOfCode: 1,
      hasErrors: false
    }
  ]
};

describe("change risk scoring", () => {
  it("includes dependency impact and exported API factors", () => {
    const graph = buildDependencyGraph(analysis);
    const report = scoreChangedFiles(analysis, graph, ["service.ts"]);
    expect(report.files).toHaveLength(1);
    expect(report.files[0]?.affectedFiles).toBe(1);
    expect(report.files[0]?.score).toBe(10);
    expect(report.level).toBe("low");
  });

  it("returns an empty report when no files changed", () => {
    const graph = buildDependencyGraph(analysis);
    const report = scoreChangedFiles(analysis, graph, []);
    expect(report.files).toHaveLength(0);
    expect(report.score).toBe(0);
  });
});
