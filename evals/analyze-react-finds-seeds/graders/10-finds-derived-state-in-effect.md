---
type: regex
pattern: "\\| react-analysis \\|[^\\n]*packages/app/src/useVisibleOrders\\.js"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a react-analysis finding at the seeded positive: useVisibleOrders stores what it can compute: an effect copies the filtered orders into state, one render late.
