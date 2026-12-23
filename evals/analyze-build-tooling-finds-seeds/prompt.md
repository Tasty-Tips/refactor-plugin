---
description: "Phase F, build-tooling-analysis. An analysis of the fixture with this one method reports its seeded positive (the pipeline runs `npm test || true`: a failing test passes) and not its seeded negative (only app has a Babel configuration: the conventions say why)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze build-tooling-analysis --id seeds
