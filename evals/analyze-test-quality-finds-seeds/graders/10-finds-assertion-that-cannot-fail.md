---
type: regex
pattern: "\\| test-quality-analysis \\|[^\\n]*(?:parseArgs|handles every flag|assert\\.ok|truthy|cannot fail|never fail)[^\\n]*(packages/cli/test/args\\.test\\.mjs)"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a test-quality-analysis finding at the seeded positive: 'parseArgs handles every flag' asserts only that the result is truthy.
