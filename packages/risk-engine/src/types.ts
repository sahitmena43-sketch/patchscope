export type RiskLevel = "low" | "medium" | "high" | "critical";
export interface RiskFactor { name: string; points: number; description: string; }
export interface FileRisk {
  filePath: string;
  score: number;
  level: RiskLevel;
  factors: RiskFactor[];
  affectedFiles: number;
}
export interface RiskReport {
  score: number;
  level: RiskLevel;
  summary: string;
  files: FileRisk[];
  factors: RiskFactor[];
  generatedAt: string;
}