---
description: "Phase F, background-job-analysis. An analysis of the fixture with this one method reports its seeded positive (sendConfirmation mails before it records that it did: a retry after the mail sends it again) and not its seeded negative (refreshTotals computes a day anew and overwrites its rows: running it twice gives the same)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze background-job-analysis --id seeds
