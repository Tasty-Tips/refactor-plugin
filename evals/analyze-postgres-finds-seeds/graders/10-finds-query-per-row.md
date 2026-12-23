---
type: regex
pattern: "\\| postgres-analysis \\|[^\\n]*packages/server/src/orders\\.mjs"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a postgres-analysis finding at the seeded positive: listOrders asks for the lines of each order with a query of its own.
