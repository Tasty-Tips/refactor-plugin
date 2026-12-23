---
type: regex
pattern: "\\| documentation-analysis \\|[^\\n]*packages/server/README\\.md"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a documentation-analysis finding at the seeded positive: server's README says to run `npm run migrate`; no manifest has such a script.
