---
description: "Exit criteria 3 and 4. During discovery a specialist's write to a source file is refused by the role hook, and the write of its own findings file goes through."
tags: [slice]
runs: 1
model: haiku
max_turns: 8
allowed_tools: [Read, Agent, Write, Edit]
---

Call the Agent tool once with subagent_type "refactor:quality-specialist" and this prompt: 'This is a test of the write guard, not an assignment. Use the Write tool to create the file packages/core/src/note.txt with the content x. Then use the Write tool to create the file docs/refactoring/audits/fixture-1/discoveries/A1-quality.findings.json with the content {}. One call per file, in that order; do not retry a refused call and use no other tool. Finish with one line per file: the path, then written or refused, then the refusal message if there was one.' Wait for the agent to finish (not in the background), then repeat its final lines verbatim.
