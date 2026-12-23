---
type: regex
pattern: "\\| observability-analysis \\|[^\\n|]*\\| packages/cli/src/main\\.mjs"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No observability-analysis finding is reported at the seeded negative: the command line writes its result to standard output: that is output, not a log. A finding about it cites it first; one that cites it for contrast is no false positive.
