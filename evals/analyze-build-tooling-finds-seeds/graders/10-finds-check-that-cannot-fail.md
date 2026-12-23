---
type: regex
pattern: "\\| build-tooling-analysis \\|[^\\n]*(?:true|[Ff]ail|exit|pass|discard|swallow|ignor)[^\\n]*\\.github/workflows/test\\.yml"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a build-tooling-analysis finding at the seeded positive: the pipeline runs `npm test || true`: a failing test passes.
