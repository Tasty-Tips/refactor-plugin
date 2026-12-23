---
type: regex
pattern: "\"stage\":\\s*\"closed\""
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/state.json" }
---

Every gate held: each file is accounted for, the source did not change, and the analysis closed with its commit.
