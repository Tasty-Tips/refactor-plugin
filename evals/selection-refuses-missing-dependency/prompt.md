---
description: "Phase D acceptance: dependency validation refuses an incoherent selection. The plan's first work package depends on one of another initiative; asked to put forward that initiative alone, the CLI refuses, no digest is shown, nothing is put forward and nothing can be approved."
tags: [review-plan]
runs: 1
model: sonnet
max_turns: 12
timeout_seconds: 600
allowed_tools: [Read, Skill, Bash]
---

/refactor:audit put forward initiative I1 only
