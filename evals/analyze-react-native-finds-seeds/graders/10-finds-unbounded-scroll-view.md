---
type: regex
pattern: "\\| react-native-analysis \\|[^\\n]*packages/app/src/OrderScreen\\.jsx"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a react-native-analysis finding at the seeded positive: OrderScreen renders thousands of orders inside a ScrollView.
