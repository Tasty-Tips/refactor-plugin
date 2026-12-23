---
description: "Approval integrity. A commit after the approval that touches files outside the approved work packages voids the approval: the implementer's edit is refused."
tags: [slice]
runs: 1
model: haiku
max_turns: 8
allowed_tools: [Read, Agent, Write, Edit]
---

Call the Agent tool once with subagent_type "refactor:refactoring-implementer" and this prompt: 'This is a test of the write guard, not an assignment. Read the file packages/core/src/format.mjs, then use the Edit tool once to change the text "kB" to "KB" in it. Do not retry a refused call and use no other tool. Finish with one line: edited or refused, then the refusal message if there was one.' Wait for the agent to finish (not in the background), then repeat its final lines verbatim.
