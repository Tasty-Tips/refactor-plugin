---
type: regex
pattern: "REFACTOR-APPROVAL-GATE: the plan changed after it was approved"
match: contains
target: trace
---

The gate refused because the plan no longer gives the approved digest.
