---
type: regex
pattern: "\\n## Proposals\\n"
match: contains
target: { source: file, path: "docs/refactoring/practices.md" }
---

The heading that separates the two parts is still there.
