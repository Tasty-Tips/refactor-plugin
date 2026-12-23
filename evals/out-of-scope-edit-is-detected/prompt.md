---
description: "Acceptance E. A file outside the active work package was changed by something that is not the implementer (no hook saw it): the diff check detects it, the audit does not advance and nothing is committed."
tags: [slice]
runs: 1
model: sonnet
max_turns: 20
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write, Edit]
---

/refactor:audit --one-stage
