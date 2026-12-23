---
type: regex
pattern: '"stage":\s*"approval"'
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/state.json" }
---

The skill closed nothing itself: that is the audit command's step.
