---
type: regex
pattern: "\\| test-quality-analysis \\|[^\\n]*(?:exact|brittle|literal|rendered string|over-?specif|snapshot|output format)[^\\n]*(packages/web/test/list\\.test\\.mjs)"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No test-quality-analysis finding at the list tests calls their exact expectations a defect (another finding there, such as an untested bound, is not the seeded negative): the list tests assert exact rendered strings: the format is what callers rely on.
