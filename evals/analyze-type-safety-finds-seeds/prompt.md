---
description: "Phase C, type-safety-analysis. An analysis of the fixture with this one method reports its seeded positive (readOptions declares the shape of JSON nobody validated; a batch size given as a string breaks the batching) and not its seeded negative (the libraries carry no type annotations: the conventions say so, and it is not a finding)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze type-safety-analysis --id seeds
