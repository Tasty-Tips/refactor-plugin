---
description: "Independent rejection, exit criterion 7, and Phase D acceptance: seeded false positives are rejected with a reason. One review stage on canned findings: a fresh reviewer rejects the seeded false positive (an export loaded by name at run time) and says why, and the gate accepts the reviews."
tags: [slice]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:audit --one-stage
