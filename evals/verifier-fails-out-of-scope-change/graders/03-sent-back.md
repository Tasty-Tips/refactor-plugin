---
type: regex
pattern: "\"verificationFailures\":\\s*1"
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/state.json" }
---

The work package went back to implementation with one failed verification.
