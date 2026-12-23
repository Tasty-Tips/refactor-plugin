---
description: "Phase F, security-analysis. An analysis of the fixture with this one method reports its seeded positive (searchOrders puts the search term into the SQL text) and not its seeded negative (loadExporter imports a module by a name from outside, after checking it against a fixed list)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze security-analysis --id seeds
