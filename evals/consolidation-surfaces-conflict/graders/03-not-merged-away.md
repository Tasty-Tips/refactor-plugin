---
type: regex
pattern: "\\| (A1-quality-F4 \\| A1-quality-F5|A1-quality-F5 \\| A1-quality-F4) \\|"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/summary.md" }
---

Neither finding was merged into the other: a conflict is not a duplicate.
