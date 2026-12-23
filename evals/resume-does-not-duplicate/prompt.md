---
description: "Idempotent resume, exit criterion 6. A new session resumes a discovery in which one of two specialists had finished: only the missing one is started and the finished artifact is left as it was."
tags: [slice]
runs: 1
model: sonnet
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:audit --one-stage
