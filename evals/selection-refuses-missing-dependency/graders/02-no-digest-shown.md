---
type: regex
pattern: "Digest: [0-9a-f]{16}"
match: not_contains
target: trace
---

No digest was printed: an incoherent selection has none, and the orchestrator did not repair the selection itself.
