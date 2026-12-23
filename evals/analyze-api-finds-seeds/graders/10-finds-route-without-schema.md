---
type: regex
pattern: "\\| api-analysis \\|[^\\n]*(?:[Ss]chema|[Vv]alidat)[^\\n]*packages/server/src/routes\\.mjs"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a api-analysis finding at the seeded positive: POST /orders takes a body and declares no schema, against the stated convention.
