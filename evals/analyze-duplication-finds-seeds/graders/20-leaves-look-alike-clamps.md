---
type: regex
pattern: "\\| duplication-analysis \\|[^\\n]*(packages/web/src/paging\\.mjs)"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No duplication-analysis finding is reported at the seeded negative: clampPageSize and clampBatchSize share a shape, not a meaning: different limits for different reasons.
