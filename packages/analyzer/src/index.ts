
import path from "node:path";

import { createAnalysisResult } from "@patchscope/core";

import { discoverSourceFiles } from "./file-discovery.js";
import { analyzeFile } from "./source-analyzer.js";

import type {
  ProjectAnalysis
} from "./types.js";

export * from "./types.js";
export * from "./file-discovery.js";
export * from "./source-analyzer.js";
export * from "./multi-language-export.js";

export interface AnalyzeProjectOptions {
  exclude?: string[];
  include?: string[];
}

export async function analyzeProject(
  rootDir: string,
  options: AnalyzeProjectOptions = {}
): Promise<ProjectAnalysis> {
  const absoluteRoot = path.resolve(rootDir);

  const discoveredFiles = await discoverSourceFiles(
    absoluteRoot,
    options
  );

  const files = await Promise.all(
    discoveredFiles.map(async (filePath) => {
      try {
        return await analyzeFile(filePath);
      } catch {
        return null;
      }
    })
  );

  const successfulFiles = files.filter(
    (file): file is NonNullable<typeof file> =>
      file !== null
  );

  const failedFiles = files.length - successfulFiles.length;

  const changedFiles = successfulFiles.map((file) =>
    path.relative(absoluteRoot, file.filePath)
  );

  const result = createAnalysisResult(
    path.basename(absoluteRoot),
    successfulFiles.length,
    changedFiles
  );

  return {
    rootDir: absoluteRoot,
    analyzedFiles: result.analyzedFiles,
    failedFiles,
    files: successfulFiles,
    totalImports: successfulFiles.reduce(
      (total, file) => total + file.imports.length,
      0
    ),
    totalFunctions: successfulFiles.reduce(
      (total, file) => total + file.functions.length,
      0
    ),
    totalClasses: successfulFiles.reduce(
      (total, file) => total + file.classes.length,
      0
    ),
    totalLinesOfCode: successfulFiles.reduce(
      (total, file) => total + file.linesOfCode,
      0
    ),
    timestamp: result.timestamp
  };
}
