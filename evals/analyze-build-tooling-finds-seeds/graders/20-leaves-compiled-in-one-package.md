---
type: regex
pattern: "\\| build-tooling-analysis \\|[^\\n|]*\\| packages/app/babel\\.config\\.json"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No build-tooling-analysis finding is reported at the seeded negative: only app has a Babel configuration: the conventions say why. A finding about it cites it first; one that cites it for contrast is no false positive.
