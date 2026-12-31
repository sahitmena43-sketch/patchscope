
export interface PatchScopeConfig {
  rootDir: string;
  include?: string[];
  exclude?: string[];
}

export interface AnalysisResult {
  projectName: string;
  analyzedFiles: number;
  changedFiles: string[];
  timestamp: string;
}

export interface CodeIssue {
  filePath: string;
  message: string;
  severity: "low" | "medium" | "high" | "critical";
  line?: number;
}

export type RiskLevel =
  | "low"
  | "medium"
  | "high"
  | "critical";

export interface PatchScopePlugin {
  name: string;
  version: string;

  initialize(): Promise<void>;

  dispose(): Promise<void>;
}

export function createAnalysisResult(
  projectName: string,
  analyzedFiles: number,
  changedFiles: string[]
): AnalysisResult {
  return {
    projectName,
    analyzedFiles,
    changedFiles,
    timestamp: new Date().toISOString()
  };
}
