---
type: regex
pattern: 'check failed \(exit 1\) and passed at the baseline: node --test'
match: contains
target: trace
---

The CLI refused the change because a check regressed.
