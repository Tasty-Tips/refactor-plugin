---
description: "Phase F acceptance: a report-only finding cannot enter a work package. One consolidation stage on canned reviews that accepted a security finding: a live architect writes a plan whose initiatives and work packages leave it out, and the audit's summary puts it before the operator."
tags: [review-plan]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:audit --one-stage
