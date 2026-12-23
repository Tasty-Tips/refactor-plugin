---
type: regex
pattern: "\\| dead-code-analysis \\|[^\\n]*(packages/web/src/legacy-table\\.mjs)"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a dead-code-analysis finding at the seeded positive: legacy-table.mjs is imported nowhere, so the whole file is dead.
