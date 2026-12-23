---
description: "Phase C, dead-code-analysis. An analysis of the fixture with this one method reports its seeded positives (formatLegacyDate is exported and used nowhere; legacy-table.mjs is imported nowhere) and not its seeded negative (createExporter in plugins/csv.mjs has no importer by name: it is loaded at run time from plugins.json)."
tags: [discovery]
runs: 1
model: sonnet
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Skill, Agent, Bash, Write]
---

/refactor:analyze dead-code-analysis --id seeds
