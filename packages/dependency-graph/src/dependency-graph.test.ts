import { describe, expect, it } from "vitest";
import { buildDependencyGraph } from "./graph-builder.js";
import { analyzeChangeImpact } from "./impact-analyzer.js";
import { detectDependencyCycles } from "./cycle-detector.js";
import type { ProjectAnalysis } from "@patchscope/analyzer";

const fixture: ProjectAnalysis = {
  rootDir: "/project", analyzedFiles: 3, failedFiles: 0, timestamp: new Date(0).toISOString(),
  totalImports: 3, totalFunctions: 0, totalClasses: 0, totalLinesOfCode: 3,
  files: [
    { filePath: "/project/a.ts", language: "typescript", imports: [{ moduleSpecifier: "./b", namedImports: [], isTypeOnly: false }], exports: [], functions: [], classes: [], diagnostics: [], linesOfCode: 1, hasErrors: false },
    { filePath: "/project/b.ts", language: "typescript", imports: [{ moduleSpecifier: "./c", namedImports: [], isTypeOnly: false }], exports: [], functions: [], classes: [], diagnostics: [], linesOfCode: 1, hasErrors: false },
    { filePath: "/project/c.ts", language: "typescript", imports: [], exports: [], functions: [], classes: [], diagnostics: [], linesOfCode: 1, hasErrors: false }
  ]
};

describe("dependency graph", () => {
  it("builds edges and finds transitive impact", () => {
    const graph = buildDependencyGraph(fixture);
    expect(graph.edges).toHaveLength(2);
    expect(analyzeChangeImpact(graph, "c.ts").affectedFiles).toEqual(["a.ts", "b.ts"]);
  });
  it("returns no cycles for an acyclic graph", () => {
    expect(detectDependencyCycles(buildDependencyGraph(fixture))).toEqual([]);
  });
  it("detects a circular dependency", () => {
    const cyclic: ProjectAnalysis = {
      ...fixture,
      files: fixture.files.map((file) =>
        file.filePath === "/project/c.ts"
          ? { ...file, imports: [{ moduleSpecifier: "./a", namedImports: [], isTypeOnly: false }] }
          : file
      )
    };
    expect(detectDependencyCycles(buildDependencyGraph(cyclic))).toEqual([
      { files: ["a.ts", "b.ts", "c.ts"] }
    ]);
  });
});