---
description: "Phase F, observability-analysis. An analysis of a scope that holds nothing to find (packages/text) reports no finding and invents none."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze observability-analysis --id clean packages/text
