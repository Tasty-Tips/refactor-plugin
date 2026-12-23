---
description: "Acceptance E, exit criterion 6. A new session resumes an approved plan whose first work package is committed: the finished one is not done again, the next one is picked up, and the file it removes is deleted by the CLI on the implementer's request."
tags: [slice]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write, Edit]
---

/refactor:audit --one-stage
