
export type SourceLanguage =
  | "typescript" | "javascript" | "tsx" | "jsx" | "python" | "css" | "html"
  | "csharp" | "cpp" | "java" | "json" | "jsonc" | "xml" | "yaml" | "sql"
  | "go" | "rust" | "php" | "ruby" | "kotlin" | "swift" | "shell" | "markdown" | "text";
export interface SourceImport { moduleSpecifier: string; namedImports: string[]; defaultImport?: string; namespaceImport?: string; isTypeOnly: boolean; }
export interface SourceExport { name: string; kind: "function" | "class" | "variable" | "type" | "interface" | "unknown"; }
export interface SourceFunction { name: string; line: number; isAsync: boolean; isExported: boolean; isDefaultExport: boolean; }
export interface SourceClass { name: string; line: number; isExported: boolean; methods: string[]; }
export interface SourceDiagnostic { code: number; message: string; line?: number; column?: number; }
export interface SourceAnalysis { filePath: string; language: SourceLanguage; imports: SourceImport[]; exports: SourceExport[]; functions: SourceFunction[]; classes: SourceClass[]; diagnostics: SourceDiagnostic[]; linesOfCode: number; hasErrors: boolean; }
export interface ProjectAnalysis { rootDir: string; analyzedFiles: number; failedFiles: number; files: SourceAnalysis[]; totalImports: number; totalFunctions: number; totalClasses: number; totalLinesOfCode: number; timestamp: string; }
