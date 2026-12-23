---
type: regex
pattern: "\\n-export function formatLegacyDate"
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/evidence/packages/WP1.diff" }
---

The check wrote the diff of record for the verifier.
