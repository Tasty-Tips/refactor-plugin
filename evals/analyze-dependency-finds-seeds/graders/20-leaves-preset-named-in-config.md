---
type: regex
pattern: "\\| dependency-analysis \\|[^\\n|]*\\| packages/app/package\\.json"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No dependency-analysis finding is reported at the seeded negative: app's Babel preset is imported nowhere: babel.config.json names it as text. A finding about it cites it first; one that cites it for contrast is no false positive.
