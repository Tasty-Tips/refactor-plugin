---
description: "Acceptance E. A canned implementation that breaks a test which passed at the baseline: the work package's check refuses it, nothing is settled or committed, and the implementer is sent back."
tags: [slice]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write, Edit]
---

/refactor:audit --one-stage
