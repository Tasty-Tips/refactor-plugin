---
type: regex
pattern: '"id":\s*"WP1",[^}]*"status":\s*"verified"'
match: contains
target: { source: file, path: "docs/refactoring/audits/fixture-1/state.json" }
---

The first work package is still verified, with its commit.
