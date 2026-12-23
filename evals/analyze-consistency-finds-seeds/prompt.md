---
description: "Phase C, consistency-analysis. An analysis of the fixture with this one method reports its seeded positive (sortFiles returns null for a key it does not know; the stated convention is to throw) and not its seeded negative (mimeOf returns a fallback instead of throwing: the conventions name this case)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze consistency-analysis --id seeds
