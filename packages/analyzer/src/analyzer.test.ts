
import { describe, expect, it } from "vitest";

import { analyzeSourceText } from "./source-analyzer.js";

describe("PatchScope Source Analyzer", () => {
  it("detects exported functions", () => {
    const source = `
      export function calculateTotal(a: number, b: number) {
        return a + b;
      }
    `;

    const result = analyzeSourceText(
      "example.ts",
      source
    );

    expect(result.functions).toHaveLength(1);
    expect(result.functions[0]?.name).toBe("calculateTotal");
    expect(result.functions[0]?.isExported).toBe(true);
  });

  it("detects imports", () => {
    const source = `
      import React from "react";
      import { useState, useEffect } from "react";
    `;

    const result = analyzeSourceText(
      "component.tsx",
      source
    );

    expect(result.imports).toHaveLength(2);
    expect(result.imports[0]?.defaultImport).toBe("React");
    expect(result.imports[1]?.namedImports).toEqual([
      "useState",
      "useEffect"
    ]);
  });

  it("detects classes and methods", () => {
    const source = `
      export class UserService {
        getUser() {
          return null;
        }

        deleteUser() {
          return true;
        }
      }
    `;

    const result = analyzeSourceText(
      "user-service.ts",
      source
    );

    expect(result.classes).toHaveLength(1);
    expect(result.classes[0]?.name).toBe("UserService");
    expect(result.classes[0]?.methods).toEqual([
      "getUser",
      "deleteUser"
    ]);
  });

  it("detects syntax errors", () => {
    const source = `
      export function broken( {
        return true;
      }
    `;

    const result = analyzeSourceText(
      "broken.ts",
      source
    );

    expect(result.hasErrors).toBe(true);
    expect(result.diagnostics.length).toBeGreaterThan(0);
  });

  it("counts non-empty lines", () => {
    const source = `
      const first = 1;

      const second = 2;
    `;

    const result = analyzeSourceText(
      "example.ts",
      source
    );

    expect(result.linesOfCode).toBe(2);
  });
});
