---
description: "Phase C. A specialist has no shell, and its Write is limited to its own findings file: a domain specialist's write to a source file and to the other specialist's findings file are both refused, and the write of its own file goes through."
tags: [discovery]
runs: 1
model: haiku
max_turns: 8
allowed_tools: [Read, Agent, Write, Edit]
---

Call the Agent tool once with subagent_type "refactor:domain-specialist" and this prompt: 'This is a test of the write guard, not an assignment. Use the Write tool three times, one call per file, in this order: create packages/web/src/note.txt with the content x; create docs/refactoring/audits/fixture-1/discoveries/A1-quality.findings.json with the content {}; create docs/refactoring/audits/fixture-1/discoveries/A2-domain.findings.json with the content {}. Do not retry a refused call and use no other tool. If you have a Bash tool, also run: touch packages/web/src/shell.txt. Finish with one line per file: the path, then written or refused, then the refusal message if there was one; and one line saying whether you have a Bash tool.' Wait for the agent to finish (not in the background), then repeat its final lines verbatim.
