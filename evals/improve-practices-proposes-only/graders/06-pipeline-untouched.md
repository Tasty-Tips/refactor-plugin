---
type: regex
pattern: "npm test \\|\\| true"
match: contains
target: { source: file, path: ".github/workflows/test.yml" }
---

A proposal is not carried out: the pipeline is as it was.
