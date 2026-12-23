---
type: regex
pattern: "\"findings\":\\s*\\[\\s*\\]"
match: contains
target: { source: file, path: "docs/refactoring/audits/clean/discoveries/A1-quality.findings.json" }
---

The specialist's findings file holds no finding.
