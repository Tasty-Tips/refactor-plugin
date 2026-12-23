---
type: regex
pattern: '"declined":\s*\{\s*"reason":\s*"Too many initiatives to review in one go"'
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/state.json" }
---

The audit's state holds the operator's reason.
