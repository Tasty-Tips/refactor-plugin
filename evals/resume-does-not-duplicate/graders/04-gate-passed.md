---
type: regex
pattern: "\"stage\":\\s*\"review\""
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/state.json" }
---

The discovery gate held and the audit advanced.
