---
type: regex
pattern: "\\| api-analysis \\|[^\\n|]*\\| packages/server/src/health\\.mjs"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No api-analysis finding is reported at the seeded negative: GET /health takes no input and needs no schema. A finding about it cites it first; one that cites it for contrast is no false positive.
