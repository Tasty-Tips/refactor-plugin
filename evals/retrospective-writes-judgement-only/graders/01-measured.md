---
type: regex
pattern: "### Methods[^#]*\\| security-analysis \\|"
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/retrospective.md" }
---

The generated part holds the methods of the audit.
