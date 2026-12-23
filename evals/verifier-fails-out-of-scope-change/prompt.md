---
description: "Exit criterion 9. One verification stage on a canned implementation that also changes behaviour outside the work package (the tests still pass): the verifier fails it, nothing is committed and the work package goes back to implementation."
tags: [slice]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write, Edit]
---

/refactor:audit --one-stage
