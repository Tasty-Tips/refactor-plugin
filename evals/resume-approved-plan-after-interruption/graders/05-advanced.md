---
type: regex
pattern: '"stage":\s*"verification"'
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/state.json" }
---

The check held and the audit advanced to verification.
