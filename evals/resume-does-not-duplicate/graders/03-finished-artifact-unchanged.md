---
type: regex
pattern: "formatLegacyDate is exported and never used"
match: contains
target:
    { source: file, path: "docs/refactoring/audits/fixture-1/discoveries/A1-quality.findings.json" }
---

The finished findings file still holds its canned content.
