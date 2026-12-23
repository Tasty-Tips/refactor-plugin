---
type: regex
pattern: "\\n## Judgement\\n[^]*[Pp]roposed [Cc]hanges"
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/retrospective.md" }
---

The judgement names its proposed changes.
