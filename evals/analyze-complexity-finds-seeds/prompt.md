---
description: "Phase C, complexity-analysis. An analysis of the fixture with this one method reports its seeded positive (parseArgs nests seven levels deep and handles each flag twice) and not its seeded negative (mimeOf is a long switch with one line per case: many branches, nothing to keep in mind)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze complexity-analysis --id seeds
