---
type: regex
pattern: "\\| I[0-9]+ \\|[^\\n]*A1-quality-F2[^\\n]*A2-domain-F1|\\| I[0-9]+ \\|[^\\n]*A2-domain-F1[^\\n]*A1-quality-F2"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/summary.md" }
---

No initiative lists both findings: the cause is planned once.
