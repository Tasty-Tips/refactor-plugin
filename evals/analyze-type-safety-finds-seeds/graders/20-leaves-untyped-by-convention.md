---
type: regex
pattern: "\\| type-safety-analysis \\|[^\\n]*(packages/core/src/format\\.mjs|packages/core/src/mime\\.mjs|packages/text/src/slug\\.mjs|packages/web/src/paging\\.mjs)"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No type-safety-analysis finding is reported at the seeded negative: the libraries carry no type annotations: the conventions say so, and it is not a finding.
