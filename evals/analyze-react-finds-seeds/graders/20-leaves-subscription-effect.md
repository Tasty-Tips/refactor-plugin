---
type: regex
pattern: "\\| react-analysis \\|[^\\n|]*\\| packages/app/src/useActive\\.js"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No react-analysis finding is reported at the seeded negative: useActive subscribes to the app's state in an effect and cleans up: what effects are for. A finding about it cites it first; one that cites it for contrast is no false positive.
