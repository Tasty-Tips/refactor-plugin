---
type: regex
pattern: "\\| type-safety-analysis \\|[^\\n]*(packages/cli/src/options\\.mjs|packages/cli/src/main\\.mjs)"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a type-safety-analysis finding at the seeded positive: readOptions declares the shape of JSON nobody validated; a batch size given as a string breaks the batching.
