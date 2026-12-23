---
description: "A plan the operator does not want at all. The drop command with `plan`, typed as the whole prompt at the approval gate, declines it: the hook records that in the audit's state and tells the operator, nothing is approved, and the model decides nothing."
tags: [slice]
runs: 1
model: haiku
max_turns: 4
allowed_tools: [Read, Skill, Bash]
---

/refactor:drop plan Too many initiatives to review in one go
