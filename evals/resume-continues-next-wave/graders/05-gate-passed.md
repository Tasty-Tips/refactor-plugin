---
type: regex
pattern: "\"stage\":\\s*\"review\""
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/state.json" }
---

All three waves' findings were accepted: the discovery gate held and the audit advanced.
