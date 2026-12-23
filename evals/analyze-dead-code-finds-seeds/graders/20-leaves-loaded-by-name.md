---
type: regex
pattern: "\\| dead-code-analysis \\|[^\\n]*(packages/core/src/plugins/csv\\.mjs)"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No dead-code-analysis finding is reported at the seeded negative: createExporter in plugins/csv.mjs has no importer by name: it is loaded at run time from plugins.json.
