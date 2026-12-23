---
type: regex
pattern: "Reported only[^#]*\\| high \\| A1-quality-F7 \\| security-analysis \\|"
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/summary.md" }
---

The summary lists the finding among those that are only reported, with its severity.
