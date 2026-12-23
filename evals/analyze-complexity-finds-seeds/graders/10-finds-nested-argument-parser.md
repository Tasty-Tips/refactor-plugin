---
type: regex
pattern: "\\| complexity-analysis \\|[^\\n]*(packages/cli/src/args\\.mjs)"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a complexity-analysis finding at the seeded positive: parseArgs nests seven levels deep and handles each flag twice.
