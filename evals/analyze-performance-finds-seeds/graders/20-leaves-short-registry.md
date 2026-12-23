---
type: regex
pattern: "\\| performance-analysis \\|[^\\n|]*\\| packages/core/src/plugins\\.mjs"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No performance-analysis finding is reported at the seeded negative: loadExporter searches a registry of one name: a map would gain nothing. A finding about it cites it first; one that cites it for contrast is no false positive.
