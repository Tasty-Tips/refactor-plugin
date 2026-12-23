---
type: regex
pattern: "\\| monorepo-analysis \\|[^\\n]*(packages/core/src/describe\\.mjs|packages/core/package\\.json)"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a monorepo-analysis finding at the seeded positive: core imports web without declaring it, and web depends on core.
