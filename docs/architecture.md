# PatchScope Architecture

PatchScope is organized as a small TypeScript monorepo.

## Packages

- `@patchscope/core`: shared types and core utilities.
- `@patchscope/analyzer`: source file discovery and TypeScript compiler API analysis.
- `@patchscope/dependency-graph`: import graph construction, reverse dependency impact, and cycle detection.
- `@patchscope/risk-engine`: deterministic risk scoring from dependency impact and source metadata.
- `@patchscope/ai-review`: provider interface and optional Anthropic Messages API integration.
- `@patchscope/cli`: command line entry point.

## Data flow

1. Discover supported source files.
2. Parse files and collect imports, exports, functions, classes, and syntax diagnostics.
3. Resolve relative imports and build a directed dependency graph.
4. Find files that depend on changed files.
5. Calculate a transparent baseline risk score.
6. Optionally send a compact analysis and diff to a configured AI review provider.

## Current limitations

The initial resolver handles relative imports. TypeScript path aliases, package export maps, dynamic imports, and full semantic type checking are not yet implemented. The risk score is a heuristic and should not be treated as a security guarantee. AI findings must be reviewed by a human.
