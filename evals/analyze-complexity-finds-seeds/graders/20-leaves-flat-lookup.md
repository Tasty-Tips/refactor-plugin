---
type: regex
pattern: "\\| complexity-analysis \\|[^\\n]*(packages/core/src/mime\\.mjs)"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No complexity-analysis finding is reported at the seeded negative: mimeOf is a long switch with one line per case: many branches, nothing to keep in mind.
