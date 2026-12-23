---
type: regex
pattern: "\"A1-quality-F1\"[^\\]]*?\"accept\"|\"accept\"[^\\]]*?\"A1-quality-F1\""
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/reviews/A1-quality.review.json" }
---

The review accepts finding A1-quality-F1, the true dead export.
