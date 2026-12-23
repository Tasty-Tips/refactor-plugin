---
type: regex
pattern: "### Causes, by method[^#]*\\| dead-code-analysis \\| 2 \\|"
match: contains
target: { source: file, path: "docs/refactoring/practices.md" }
---

The generated part counts the confirmed items per method.
