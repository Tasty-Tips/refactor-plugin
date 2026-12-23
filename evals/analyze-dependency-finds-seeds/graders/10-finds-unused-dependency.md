---
type: regex
pattern: "\\| dependency-analysis \\|[^\\n]*packages/server/package\\.json"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a dependency-analysis finding at the seeded positive: server declares dayjs and nothing uses it.
