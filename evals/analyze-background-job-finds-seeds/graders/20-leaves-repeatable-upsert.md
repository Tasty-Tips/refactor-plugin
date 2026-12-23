---
type: regex
pattern: "\\| background-job-analysis \\|[^\\n|]*\\| packages/server/src/jobs/totals\\.mjs"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No background-job-analysis finding is reported at the seeded negative: refreshTotals computes a day anew and overwrites its rows: running it twice gives the same. A finding about it cites it first; one that cites it for contrast is no false positive.
