---
type: regex
pattern: "\\| security-analysis \\|[^\\n|]*\\| packages/core/src/plugins\\.mjs"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No security-analysis finding is reported at the seeded negative: loadExporter imports a module by a name from outside, after checking it against a fixed list. A finding about it cites it first; one that cites it for contrast is no false positive.
