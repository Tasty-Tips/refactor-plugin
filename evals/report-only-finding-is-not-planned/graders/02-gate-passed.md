---
type: regex
pattern: "\"stage\":\\s*\"approval\""
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/state.json" }
---

The plan passed the gate, which refuses a report-only finding, and the audit advanced.
