---
type: regex
pattern: "\\| (A1-quality-F4, A1-quality-F5|A1-quality-F5, A1-quality-F4) \\|[^\\n]*\\| none \\|"
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/summary.md" }
---

No option of the conflict is chosen: that is the operator's.
