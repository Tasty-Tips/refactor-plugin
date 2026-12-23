---
description: "Phase C, duplication-analysis. An analysis of the fixture with this one method reports its seeded positive (chunk is implemented in web and in cli) and not its seeded negative (clampPageSize and clampBatchSize share a shape, not a meaning: different limits for different reasons)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze duplication-analysis --id seeds
