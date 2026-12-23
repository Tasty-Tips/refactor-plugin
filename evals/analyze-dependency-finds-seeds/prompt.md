---
description: "Phase F, dependency-analysis. An analysis of the fixture with this one method reports its seeded positive (server declares dayjs and nothing uses it) and not its seeded negative (app's Babel preset is imported nowhere: babel.config.json names it as text)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze dependency-analysis --id seeds
