import { readdir } from "node:fs/promises";
import path from "node:path";

export const SUPPORTED_EXTENSIONS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs", ".py", ".pyw",
  ".css", ".scss", ".sass", ".less", ".html", ".htm", ".cs", ".cpp", ".cc", ".cxx",
  ".hpp", ".h", ".java", ".json", ".jsonc", ".xml", ".yaml", ".yml", ".sql",
  ".go", ".rs", ".php", ".rb", ".kt", ".kts", ".swift", ".sh", ".bash", ".md"
]);
const DEFAULT_EXCLUDED_DIRECTORIES = new Set([
  "node_modules", ".git", ".next", ".nuxt", "dist", "build", "coverage", "vendor",
  ".cache", "bin", "obj", ".venv", "venv", "__pycache__", ".idea"
]);
export interface FileDiscoveryOptions { include?: string[]; exclude?: string[]; }
export async function discoverSourceFiles(rootDir: string, options: FileDiscoveryOptions = {}): Promise<string[]> {
  const absoluteRoot = path.resolve(rootDir);
  const excluded = new Set([...DEFAULT_EXCLUDED_DIRECTORIES, ...(options.exclude ?? [])]);
  const files: string[] = [];
  async function walk(directory: string): Promise<void> {
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) { if (!excluded.has(entry.name)) await walk(fullPath); continue; }
      if (!entry.isFile() || !SUPPORTED_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) continue;
      if (options.include?.length && !options.include.some((pattern) => entry.name.endsWith(pattern))) continue;
      files.push(fullPath);
    }
  }
  await walk(absoluteRoot);
  return files;
}
