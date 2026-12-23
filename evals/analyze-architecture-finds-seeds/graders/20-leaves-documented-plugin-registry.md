---
type: regex
pattern: "\\| architecture-analysis \\|[^\\n]*(packages/core/src/plugins\\.mjs|packages/core/src/plugins/csv\\.mjs|packages/core/plugins\\.json)"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No architecture-analysis finding is reported at the seeded negative: export plugins are loaded by name from a registry: a documented extension point, not a hidden dependency.
