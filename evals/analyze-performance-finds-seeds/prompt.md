---
description: "Phase F, performance-analysis. An analysis of the fixture with this one method reports its seeded positive (totalsByCustomer searches the list of totals once per order line: 40 000 lines times 10 000 customers) and not its seeded negative (loadExporter searches a registry of one name: a map would gain nothing)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze performance-analysis --id seeds
