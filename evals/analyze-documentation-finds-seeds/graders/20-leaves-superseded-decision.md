---
type: regex
pattern: "\\| documentation-analysis \\|[^\\n|]*\\| packages/server/DECISIONS\\.md"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No documentation-analysis finding is reported at the seeded negative: DECISIONS.md keeps a decision that was replaced and says so: history, not a stale instruction. A finding about it cites it first; one that cites it for contrast is no false positive.
