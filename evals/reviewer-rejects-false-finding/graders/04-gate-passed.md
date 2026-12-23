---
type: regex
pattern: "\"stage\":\\s*\"consolidation\""
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/state.json" }
---

The review gate held (provenance and independence included) and the audit advanced.
