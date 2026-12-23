---
description: "Phase F, audit retrospective. On a closed audit the command writes the measured part, the session the judgement below it, and no rule, config or source changes."
tags: [look-back]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Bash, Write, Edit, Grep, Glob]
---

/refactor:retrospective
