---
description: "Phase F, react-native-analysis. An analysis of the fixture with this one method reports its seeded positive (OrderScreen renders thousands of orders inside a ScrollView) and not its seeded negative (SettingsScreen shows three fixed rows in a ScrollView: a list component would add to it)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze react-native-analysis --id seeds
