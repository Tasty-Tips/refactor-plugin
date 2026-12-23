---
type: regex
pattern: '"stage":\s*"implementation"'
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/state.json" }
---

The audit is still at implementation.
