---
description: "Phase F, postgres-analysis. An analysis of the fixture with this one method reports its seeded positive (listOrders asks for the lines of each order with a query of its own) and not its seeded negative (a column that one migration adds and a later one drops: history, not dead schema)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze postgres-analysis --id seeds
