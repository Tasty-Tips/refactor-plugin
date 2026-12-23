---
type: regex
pattern: '"commit":'
match: not_contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/state.json" }
---

Nothing is committed before a verifier has passed the change.
