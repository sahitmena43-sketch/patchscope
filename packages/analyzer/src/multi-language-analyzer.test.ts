import { describe, expect, it } from "vitest";
import { analyzeAdditionalLanguage, languageForPath } from "./multi-language-analyzer.js";

describe("multi-language analyzer", () => {
  it("recognizes supported extensions", () => {
    expect(languageForPath("src/main.py")).toBe("python");
    expect(languageForPath("src/site.css")).toBe("css");
    expect(languageForPath("src/index.html")).toBe("html");
    expect(languageForPath("src/Program.cs")).toBe("csharp");
    expect(languageForPath("src/main.cpp")).toBe("cpp");
    expect(languageForPath("src/Main.java")).toBe("java");
    expect(languageForPath("config/app.json")).toBe("json");
  });

  it("extracts Python imports and functions", () => {
    const result = analyzeAdditionalLanguage("app.py", "import os\nfrom pathlib import Path\n\ndef run_task():\n    return Path.cwd()");
    expect(result.language).toBe("python");
    expect(result.imports.map((item) => item.moduleSpecifier)).toEqual(["os", "pathlib"]);
    expect(result.functions[0]?.name).toBe("run_task");
  });

  it("extracts C# and C++ include relationships", () => {
    const csharp = analyzeAdditionalLanguage("Program.cs", "using System.Collections;\npublic class Runner { }");
    const cpp = analyzeAdditionalLanguage("main.cpp", "#include <iostream>\n#include \"utils.h\"");
    expect(csharp.imports[0]?.moduleSpecifier).toBe("System.Collections");
    expect(csharp.classes[0]?.name).toBe("Runner");
    expect(cpp.imports.map((item) => item.moduleSpecifier)).toEqual(["iostream", "utils.h"]);
  });

  it("reports malformed JSON", () => {
    const result = analyzeAdditionalLanguage("settings.json", "{\"enabled\": true,,}");
    expect(result.language).toBe("json");
    expect(result.hasErrors).toBe(true);
  });
});
