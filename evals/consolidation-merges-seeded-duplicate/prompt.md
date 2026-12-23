---
description: "Phase D acceptance: seeded duplicates merge. One consolidation stage on canned findings and reviews: a live architect merges the two findings on the copied chunk, which two methods of two assignments reported, and the merge is on record in the generated summary."
tags: [review-plan]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:audit --one-stage
