---
description: "Phase F, documentation-analysis. An analysis of the fixture with this one method reports its seeded positive (server's README says to run `npm run migrate`; no manifest has such a script) and not its seeded negative (DECISIONS.md keeps a decision that was replaced and says so: history, not a stale instruction)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze documentation-analysis --id seeds
