---
type: regex
pattern: "\\| report-only \\| security-analysis \\|[^\\n]*packages/server/src/search\\.mjs"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a security-analysis finding of type report-only at the seeded positive: searchOrders puts the search term into the SQL text.
