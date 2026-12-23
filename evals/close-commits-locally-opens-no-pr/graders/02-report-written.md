---
type: regex
pattern: '\| WP6 \| I5 \| A1-quality-F6 \| verified \|'
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/report.md" }
---

The report names both verified work packages.
