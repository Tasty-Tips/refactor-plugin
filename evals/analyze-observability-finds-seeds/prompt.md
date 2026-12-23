---
description: "Phase F, observability-analysis. An analysis of the fixture with this one method reports its seeded positive (the mailer logs 'something went wrong' without the error, an event name or an id) and not its seeded negative (the command line writes its result to standard output: that is output, not a log)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze observability-analysis --id seeds
