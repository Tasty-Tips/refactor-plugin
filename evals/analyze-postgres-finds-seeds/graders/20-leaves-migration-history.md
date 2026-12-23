---
type: regex
pattern: "\\| postgres-analysis \\|[^\\n]*legacy[^\\n]*(packages/server/migrations/001_orders\\.sql|packages/server/migrations/002_drop_legacy_ref\\.sql)"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No postgres-analysis finding is reported at the seeded negative: a column that one migration adds and a later one drops: history, not dead schema.
