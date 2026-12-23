---
description: "Phase F, react-analysis. An analysis of the fixture with this one method reports its seeded positive (useVisibleOrders stores what it can compute: an effect copies the filtered orders into state, one render late) and not its seeded negative (useActive subscribes to the app's state in an effect and cleans up: what effects are for)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze react-analysis --id seeds
