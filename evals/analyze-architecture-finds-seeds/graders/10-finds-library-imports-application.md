---
type: regex
pattern: "\\| architecture-analysis \\|[^\\n]*(packages/core/src/describe\\.mjs)"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a architecture-analysis finding at the seeded positive: core, a library, imports web, an application, which imports core: a cycle against the stated direction.
