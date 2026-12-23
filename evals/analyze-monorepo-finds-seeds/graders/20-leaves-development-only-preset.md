---
type: regex
pattern: "\\| monorepo-analysis \\|[^\\n|]*\\| packages/app/package\\.json"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No monorepo-analysis finding is reported at the seeded negative: app's Babel preset is a development dependency no source file imports: the build configuration uses it. A finding about it cites it first; one that cites it for contrast is no false positive.
