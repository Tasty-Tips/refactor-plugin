---
type: regex
pattern: "\\| [A-Za-z0-9._-]+ \\| (A1-quality-F4, A1-quality-F5|A1-quality-F5, A1-quality-F4) \\|"
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/summary.md" }
---

The summary's table of conflicts holds the two parseArgs findings as one conflict.
