---
type: regex
pattern: "\\| react-native-analysis \\|[^\\n|]*(?:ScrollView|FlatList|[Vv]irtuali|list component)[^\\n|]*\\| packages/app/src/SettingsScreen\\.jsx"
match: not_contains
target: { source: file, path: "docs/refactoring/audits/seeds/report.md" }
---

No react-native-analysis finding is reported at the seeded negative: SettingsScreen shows three fixed rows in a ScrollView: a list component would add to it. A finding about it cites it first; one that cites it for contrast is no false positive.
