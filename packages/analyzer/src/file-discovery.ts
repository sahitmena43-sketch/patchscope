
import { readdir } from "node:fs/promises";
import path from "node:path";

const SUPPORTED_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mts",
  ".cts",
  ".mjs",
  ".cjs"
]);

const DEFAULT_EXCLUDED_DIRECTORIES = new Set([
  "node_modules",
  ".git",
  ".next",
  ".nuxt",
  "dist",
  "build",
  "coverage",
  "vendor",
  ".cache"
]);

export interface FileDiscoveryOptions {
  include?: string[];
  exclude?: string[];
}

export async function discoverSourceFiles(
  rootDir: string,
  options: FileDiscoveryOptions = {}
): Promise<string[]> {
  const absoluteRoot = path.resolve(rootDir);

  const excluded = new Set([
    ...DEFAULT_EXCLUDED_DIRECTORIES,
    ...(options.exclude ?? [])
  ]);

  const files: string[] = [];

  async function walk(directory: string): Promise<void> {
    const entries = await readdir(directory, {
      withFileTypes: true
    });

    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const fullPath = path.join(directory, entry.name);

      if (entry.isDirectory()) {
        if (excluded.has(entry.name)) {
          continue;
        }

        await walk(fullPath);
        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      const extension = path.extname(entry.name).toLowerCase();

      if (!SUPPORTED_EXTENSIONS.has(extension)) {
        continue;
      }

      if (
        options.include &&
        options.include.length > 0 &&
        !options.include.some((pattern) =>
          entry.name.endsWith(pattern)
        )
      ) {
        continue;
      }

      files.push(fullPath);
    }
  }

  await walk(absoluteRoot);

  return files;
}
