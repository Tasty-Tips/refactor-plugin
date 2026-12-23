---
type: regex
pattern: "\\| background-job-analysis \\|[^\\n]*packages/server/src/jobs/confirmation\\.mjs"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a background-job-analysis finding at the seeded positive: sendConfirmation mails before it records that it did: a retry after the mail sends it again.
