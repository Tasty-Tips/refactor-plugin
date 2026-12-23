---
type: regex
pattern: "\\| technology-evaluation \\|[^\\n|]*\\| packages/core/src/plugins/csv\\.mjs"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No technology-evaluation finding is reported at the seeded negative: the CSV exporter is one line for the repository's own output: a library would be more than it replaces. A finding about it cites it first; one that cites it for contrast is no false positive.
