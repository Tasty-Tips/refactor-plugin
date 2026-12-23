---
type: regex
pattern: "\"stage\":\\s*\"approval\""
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/state.json" }
---

The audit did not leave the approval stage.
