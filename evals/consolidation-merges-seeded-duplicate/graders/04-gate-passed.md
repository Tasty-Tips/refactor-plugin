---
type: regex
pattern: "\"stage\":\\s*\"approval\""
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/state.json" }
---

The plan passed the consolidation gate (written by the architect, every pair on the same code spoken about) and the audit advanced.
