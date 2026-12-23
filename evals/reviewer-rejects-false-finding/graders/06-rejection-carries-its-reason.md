---
type: regex
pattern: "\"A1-quality-F3\"[^\\]]*?\"rejectionReason\":\\s*\"(contradicted-by-code|intended)\"|\"rejectionReason\":\\s*\"(contradicted-by-code|intended)\"[^\\]]*?\"A1-quality-F3\""
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/reviews/A1-quality.review.json" }
---

The rejection of the false positive carries a reason that fits it: the code shows the export is used, by a documented design.
