---
type: regex
pattern: "\\| technology-evaluation \\|[^\\n]*packages/cli/src/args\\.mjs"
match: contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

The report lists a technology-evaluation finding at the seeded positive: parseArgs is a hand-written command-line parser; node:util has had one since Node.js 18.
