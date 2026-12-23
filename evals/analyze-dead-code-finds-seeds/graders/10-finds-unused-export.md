---
type: regex
pattern: "\\| dead-code-analysis \\|[^\\n]*(packages/core/src/format\\.mjs)"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a dead-code-analysis finding at the seeded positive: formatLegacyDate is exported and used nowhere.
