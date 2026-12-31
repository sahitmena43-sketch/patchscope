import { NextResponse } from "next/server";
import { unzipSync } from "fflate";
import path from "node:path";
import { analyzeSourceText } from "@patchscope/analyzer";
import { analyzeAdditionalLanguage, languageForPath } from "@patchscope/analyzer/multi-language";
import { buildDependencyGraph, detectDependencyCycles } from "@patchscope/dependency-graph";
import { scoreChangedFiles } from "@patchscope/risk-engine";

export const runtime = "nodejs";
export const maxDuration = 60;
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const MAX_TOTAL_UNCOMPRESSED = 100 * 1024 * 1024;
const MAX_FILES = 2000;
const SKIP_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", "coverage", "vendor", ".venv", "venv", "__pycache__", "bin", "obj"]);
const SKIP_EXTENSIONS = new Set([".exe", ".dll", ".so", ".dylib", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".pdf", ".zip", ".mp4", ".mp3", ".woff", ".woff2", ".ttf", ".otf", ".lock"]);

function isSafeSourcePath(name: string): boolean {
  const normalized = name.replace(/\\/g, "/");
  if (!normalized || normalized.startsWith("/") || /^[a-z]:/i.test(normalized)) return false;
  const parts = normalized.split("/");
  if (parts.some((part) => part === ".." || SKIP_DIRS.has(part))) return false;
  return !SKIP_EXTENSIONS.has(path.extname(normalized).toLowerCase());
}

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const upload = form.get("file");
    if (!(upload instanceof File)) return NextResponse.json({ error: "Choose a ZIP file." }, { status: 400 });
    if (!upload.name.toLowerCase().endsWith(".zip")) return NextResponse.json({ error: "Only .zip files are supported." }, { status: 400 });
    if (upload.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "ZIP file exceeds the 25 MB upload limit." }, { status: 413 });

    const bytes = new Uint8Array(await upload.arrayBuffer());
    const entries = unzipSync(bytes);
    const names = Object.keys(entries);
    if (names.length > MAX_FILES) return NextResponse.json({ error: "ZIP contains too many entries. Maximum is 2,000." }, { status: 413 });

    let totalBytes = 0;
    const sourceFiles = new Map<string, string>();
    for (const name of names) {
      const data = entries[name];
      if (!data || name.endsWith("/") || !isSafeSourcePath(name)) continue;
      totalBytes += data.byteLength;
      if (totalBytes > MAX_TOTAL_UNCOMPRESSED) return NextResponse.json({ error: "Expanded ZIP exceeds the 100 MB safety limit." }, { status: 413 });
      const normalized = name.replace(/\\/g, "/").replace(/^\.\/+/, "");
      const ext = path.extname(normalized).toLowerCase();
      const supported = [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs", ".py", ".pyw", ".css", ".scss", ".sass", ".less", ".html", ".htm", ".cs", ".cpp", ".cc", ".cxx", ".hpp", ".h", ".java", ".json", ".jsonc", ".xml", ".yaml", ".yml", ".sql", ".go", ".rs", ".php", ".rb", ".kt", ".kts", ".swift", ".sh", ".bash", ".md"].includes(ext);
      if (!supported) continue;
      sourceFiles.set(normalized, new TextDecoder("utf-8", { fatal: false }).decode(data));
    }

    if (!sourceFiles.size) return NextResponse.json({ error: "No supported source files were found in this ZIP." }, { status: 400 });

    const rootDir = "/patchscope-upload";
    const files = [...sourceFiles.entries()].map(([relativePath, content]) => {
      const absolutePath = path.posix.join(rootDir, relativePath);
      const tsLike = [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs"].includes(path.extname(relativePath).toLowerCase());
      return tsLike ? analyzeSourceText(absolutePath, content) : analyzeAdditionalLanguage(absolutePath, content);
    });
    const analysis = {
      rootDir,
      analyzedFiles: files.length,
      failedFiles: 0,
      files,
      totalImports: files.reduce((sum, file) => sum + file.imports.length, 0),
      totalFunctions: files.reduce((sum, file) => sum + file.functions.length, 0),
      totalClasses: files.reduce((sum, file) => sum + file.classes.length, 0),
      totalLinesOfCode: files.reduce((sum, file) => sum + file.linesOfCode, 0),
      timestamp: new Date().toISOString()
    };
    const graph = buildDependencyGraph(analysis);
    const risk = scoreChangedFiles(analysis, graph, files.map((file) => path.posix.relative(rootDir, file.filePath)));
    const report = { analysis, graph, cycles: detectDependencyCycles(graph), ...risk, metadata: { source: "zip-upload", fileName: upload.name, supportedFiles: files.length, languages: [...new Set(files.map((file) => file.language))].sort() } };
    return NextResponse.json(report);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not analyze this ZIP file.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
