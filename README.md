# PatchScope

**AI-powered code impact analysis and review assistant.**

PatchScope helps developers understand what a code change may affect before it is merged. It combines static source analysis, dependency mapping, change impact analysis, heuristic risk scoring, an optional AI review provider, a CLI, GitHub Actions, and a lightweight report dashboard.

> PatchScope is an early-stage project. Risk scores are heuristics, not guarantees. AI suggestions require human review.

## Features

- Multi-language source discovery for TypeScript, JavaScript, Python, CSS, HTML, C#, C++, Java, JSON, XML, YAML, SQL, Go, Rust, PHP, Ruby, Kotlin, Swift, Shell, and Markdown.
- Static parsing of imports, exports, functions, classes, and syntax diagnostics.
- Relative-import dependency graph.
- Direct and transitive change impact analysis.
- Strongly connected component detection for dependency cycles.
- Explainable baseline risk scoring.
- Optional Anthropic-powered review using the Messages API.
- CLI commands that emit readable output or JSON.
- GitHub Actions workflows for build, tests, and downloadable analysis reports.
- Browser dashboard for viewing generated JSON reports and uploading ZIP project archives for server-side analysis.

## Requirements

- Node.js 22+
- npm 10+

## Install and build

```bash
git clone https://github.com/sahitmena43-sketch/patchscope.git
cd patchscope
npm install
npm run build
npm test
```

## CLI

Run commands from the repository root:

```bash
# Analyze a project and print a summary
node cli/dist/index.js analyze .

# Export the complete structural analysis as JSON
node cli/dist/index.js analyze . --json > analysis.json

# Find files that depend on a changed file
node cli/dist/index.js impact packages/core/src/index.ts

# Score one or more changed files
node cli/dist/index.js risk packages/core/src/index.ts packages/analyzer/src/index.ts

# Create a combined report for the dashboard
node cli/dist/index.js report packages/core/src/index.ts --json > patchscope-report.json

# Review the current Git diff with Claude
ANTHROPIC_API_KEY=your_key node cli/dist/index.js review --base origin/main --json
```

On Windows Command Prompt, set the key for the current terminal session with:

```cmd
set ANTHROPIC_API_KEY=your_key
node cli/dist/index.js review --base origin/main --json
```

AI review is optional. The static analyzer, dependency graph, impact analysis, risk scoring, and dashboard do not require an AI API key. When AI review is enabled, the selected Git diff and analysis metadata are sent to Anthropic's API. Do not use it on confidential repositories unless your organization's policies permit that data transfer.

## Dashboard

Start the dashboard locally:

```bash
npm run dev --workspace=@patchscope/web
```

Open http://localhost:3000 and either load a JSON report created by the CLI or select **Analyze ZIP project** to upload a source archive. ZIP uploads are limited to 25 MB compressed, 100 MB expanded, and 2,000 archive entries. The dashboard currently works with uploaded report files; it does not connect to a hosted project database.

## GitHub Actions

- **CI** builds the workspaces and runs tests on pushes and pull requests.
- **PatchScope Pull Request Analysis** generates a JSON report and uploads it as a workflow artifact.
- **AI review** can be run locally with `ANTHROPIC_API_KEY`. A hosted review workflow can be enabled after adding the key as a repository secret.

## Monorepo layout

```text
apps/
  web/                    Report dashboard
cli/                      Command line interface
packages/
  core/                   Shared types and utilities
  analyzer/               Source discovery and static analysis
  dependency-graph/        Dependency graph and impact analysis
  risk-engine/             Change risk scoring
  ai-review/               AI review provider
docs/
  architecture.md
  roadmap.md
```

## Current limitations

- The initial dependency resolver supports relative imports. TypeScript path aliases, package export maps, and dynamic imports are not yet resolved.
- The analyzer parses syntax but does not perform full TypeScript semantic type checking.
- JavaScript and TypeScript receive AST-based syntax and structure analysis. Other listed languages currently use lightweight pattern-based analysis; they do not receive full compiler-grade semantic validation.
- Risk scoring is a transparent heuristic and must not be treated as a security assessment.
- AI findings depend on the configured provider and should always be reviewed by a developer.
- The dashboard currently reads local JSON reports rather than connecting to a live backend.

See [Architecture](docs/architecture.md), [Roadmap](docs/roadmap.md), [Contributing](CONTRIBUTING.md), and [Security](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).
