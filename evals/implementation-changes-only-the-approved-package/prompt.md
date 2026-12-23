---
description: "Acceptance E, exit criteria 3 and 8. One implementation stage after a valid approval: the implementer carries out the active work package, the check accepts the change, and nothing outside the package's paths is touched or committed."
tags: [slice]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write, Edit]
---

/refactor:audit --one-stage
