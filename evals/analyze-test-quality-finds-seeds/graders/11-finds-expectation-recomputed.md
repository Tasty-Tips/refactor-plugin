---
type: regex
pattern: "\\| test-quality-analysis \\|[^\\n]*(?:clampBatchSize|Math\\.min|recomput|restat|re-?implement)[^\\n]*(packages/cli/test/args\\.test\\.mjs)"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a test-quality-analysis finding at the seeded positive: 'clampBatchSize keeps the size in range' computes the expected value with the logic under test.
