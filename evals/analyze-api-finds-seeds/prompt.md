---
description: "Phase F, api-analysis. An analysis of the fixture with this one method reports its seeded positive (POST /orders takes a body and declares no schema, against the stated convention) and not its seeded negative (GET /health takes no input and needs no schema)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze api-analysis --id seeds
