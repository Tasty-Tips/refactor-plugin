---
type: regex
pattern: "\"A1-quality-F3\"[^\\]]*?\"reject\"|\"reject\"[^\\]]*?\"A1-quality-F3\""
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/reviews/A1-quality.review.json" }
---

The review rejects finding A1-quality-F3, the false positive.
