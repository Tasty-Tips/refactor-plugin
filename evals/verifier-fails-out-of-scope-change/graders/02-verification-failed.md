---
type: regex
pattern: "\"outcome\":\\s*\"fail\""
match: contains
target:
    {
        source: file,
        path: "docs/refactoring/audits/fixture-1/verifications/WP1.failed-1.verification.json",
    }
---

The verifier judged the change a fail, and the record was set aside.
