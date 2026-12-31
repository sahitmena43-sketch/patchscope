import type { ProjectAnalysis } from "@patchscope/analyzer";

export interface DependencyNode {
  id: string;
  filePath: string;
  language: string;
  imports: number;
  exports: number;
  linesOfCode: number;
}
export interface DependencyEdge {
  from: string;
  to: string;
  importedAs: string;
}
export interface UnresolvedImport {
  from: string;
  specifier: string;
  reason: string;
}
export interface DependencyGraph {
  rootDir: string;
  nodes: DependencyNode[];
  edges: DependencyEdge[];
  unresolvedImports: UnresolvedImport[];
  externalImports: string[];
  statistics: GraphStatistics;
}
export interface GraphStatistics {
  totalFiles: number;
  totalEdges: number;
  totalUnresolvedImports: number;
  totalExternalImports: number;
  filesWithoutDependencies: number;
  filesWithoutDependents: number;
}
export interface ImpactResult {
  changedFile: string;
  affectedFiles: string[];
  directDependents: string[];
  totalAffected: number;
}
export interface DependencyCycle {
  files: string[];
}
export interface GraphBuildOptions {
  resolveExtensions?: string[];
}
export type { ProjectAnalysis };