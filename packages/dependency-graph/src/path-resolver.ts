import { existsSync, statSync } from "node:fs";
import path from "node:path";
const DEFAULT_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs", ".py", ".pyw", ".css", ".scss", ".sass", ".less", ".html", ".htm", ".cs", ".cpp", ".cc", ".cxx", ".hpp", ".h", ".java", ".json", ".jsonc", ".xml", ".yaml", ".yml", ".sql", ".go", ".rs", ".php", ".rb", ".kt", ".kts", ".swift", ".sh"];
export interface ResolveImportResult { resolvedPath: string | null; reason: string; }
export function resolveImportPath(importerPath: string, specifier: string, extensions: string[] = DEFAULT_EXTENSIONS): ResolveImportResult {
  if (!specifier.startsWith(".") && !specifier.startsWith("/")) return { resolvedPath: null, reason: "external-or-package-import" };
  const basePath = path.resolve(path.dirname(importerPath), specifier);
  const candidates = [basePath, ...extensions.map((extension) => basePath + extension), ...extensions.map((extension) => path.join(basePath, "index" + extension))];
  for (const candidate of candidates) {
    try { if (existsSync(candidate) && statSync(candidate).isFile()) return { resolvedPath: path.resolve(candidate), reason: "resolved" }; }
    catch { /* Continue to the next candidate. */ }
  }
  return { resolvedPath: null, reason: "relative-file-not-found" };
}
