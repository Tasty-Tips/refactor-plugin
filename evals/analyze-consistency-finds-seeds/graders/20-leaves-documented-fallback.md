---
type: regex
pattern: "\\| consistency-analysis \\|[^\\n]*(packages/core/src/mime\\.mjs)"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No consistency-analysis finding is reported at the seeded negative: mimeOf returns a fallback instead of throwing: the conventions name this case.
