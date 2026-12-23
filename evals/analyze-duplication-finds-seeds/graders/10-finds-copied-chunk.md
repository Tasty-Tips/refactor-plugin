---
type: regex
pattern: "\\| duplication-analysis \\|[^\\n]*(packages/web/src/list\\.mjs|packages/cli/src/batch\\.mjs)"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a duplication-analysis finding at the seeded positive: chunk is implemented in web and in cli.
