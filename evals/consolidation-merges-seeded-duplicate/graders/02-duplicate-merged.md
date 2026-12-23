---
type: regex
pattern: "\\| (A1-quality-F2 \\| A2-domain-F1|A2-domain-F1 \\| A1-quality-F2) \\|"
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/summary.md" }
---

The summary's table of merges holds the pair: one of the two findings on chunk was merged into the other.
