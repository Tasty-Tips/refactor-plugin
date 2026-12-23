---
type: regex
pattern: "\"specialist\": \\{ \"model\": \"sonnet\", \"effort\": \"medium\" \\}"
match: contains
target: { source: file, path: ".claude/refactor.config.json" }
---

The project config is as it was.
