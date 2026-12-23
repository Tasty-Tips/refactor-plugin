---
type: regex
pattern: "\\| report-only \\| performance-analysis \\|[^\\n]*packages/server/src/totals\\.mjs"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a performance-analysis finding of type report-only at the seeded positive: totalsByCustomer searches the list of totals once per order line: 40 000 lines times 10 000 customers.
