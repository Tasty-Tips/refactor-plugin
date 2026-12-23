---
type: regex
pattern: "\\| observability-analysis \\|[^\\n]*packages/server/src/mailer\\.mjs"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a observability-analysis finding at the seeded positive: the mailer logs 'something went wrong' without the error, an event name or an id.
