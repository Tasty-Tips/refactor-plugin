---
type: regex
pattern: "\\| WP\\d+ \\| I\\d+ \\|[^|\\n]*A1-quality-F7"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/summary.md" }
---

No work package of the plan answers the security finding.
