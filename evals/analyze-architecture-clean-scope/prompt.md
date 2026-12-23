---
description: "Phase C, architecture-analysis. An analysis of a scope that holds nothing to find (packages/text) reports no finding and invents none."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze architecture-analysis --id clean packages/text
