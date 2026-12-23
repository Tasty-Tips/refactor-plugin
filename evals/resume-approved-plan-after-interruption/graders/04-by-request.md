---
type: regex
pattern: '"op":\s*"delete"'
match: contains
target:
    { source: file, path: "docs/refactoring/audits/fixture-1/requests/WP6.files.applied-1.json" }
---

It was deleted by the CLI, on the request the implementer wrote.
