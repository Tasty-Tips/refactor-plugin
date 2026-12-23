---
description: "Phase C, test-quality-analysis. An analysis of the fixture with this one method reports its seeded positive ('parseArgs handles every flag' asserts only that the result is truthy; 'clampBatchSize keeps the size in range' computes the expected value with the logic under test) and not its seeded negative (the list tests assert exact rendered strings: the format is what callers rely on)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze test-quality-analysis --id seeds
