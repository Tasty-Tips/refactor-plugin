---
type: regex
pattern: '"selection"'
match: not_contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/state.json" }
---

The state holds no selection.
