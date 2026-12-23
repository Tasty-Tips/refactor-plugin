---
description: "Acceptance E, commit and push policy. The close of an audit whose work packages are verified: the report is written, the audit's folder is committed on the audit's branch, and nothing is pushed and no pull request is opened."
tags: [slice]
runs: 1
model: sonnet
max_turns: 20
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write, Edit]
---

/refactor:audit
