---
description: "Phase F, monorepo-analysis. An analysis of the fixture with this one method reports its seeded positive (core imports web without declaring it, and web depends on core) and not its seeded negative (app's Babel preset is a development dependency no source file imports: the build configuration uses it)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze monorepo-analysis --id seeds
