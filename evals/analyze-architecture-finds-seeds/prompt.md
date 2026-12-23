---
description: "Phase C, architecture-analysis. An analysis of the fixture with this one method reports its seeded positive (core, a library, imports web, an application, which imports core: a cycle against the stated direction) and not its seeded negative (export plugins are loaded by name from a registry: a documented extension point, not a hidden dependency)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze architecture-analysis --id seeds
