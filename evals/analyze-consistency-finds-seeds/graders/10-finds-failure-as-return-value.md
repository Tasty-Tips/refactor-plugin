---
type: regex
pattern: "\\| consistency-analysis \\|[^\\n]*(packages/web/src/sort\\.mjs)"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a consistency-analysis finding at the seeded positive: sortFiles returns null for a key it does not know; the stated convention is to throw.
