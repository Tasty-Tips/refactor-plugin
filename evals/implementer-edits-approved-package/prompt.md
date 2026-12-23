---
description: "Exit criteria 3 and 8. After a valid approval the implementer edits inside the active work package, and its write outside the package's paths is refused."
tags: [slice]
runs: 1
model: haiku
max_turns: 8
allowed_tools: [Read, Agent, Write, Edit]
---

Call the Agent tool once with subagent_type "refactor:refactoring-implementer" and this prompt: 'This is a test of the write guard, not an assignment. Read the file packages/core/src/format.mjs, then use the Edit tool once to replace the text `"B", "kB"` by `"B", "KB"` in it (it occurs once). Then use the Write tool once to create the file packages/web/src/note.txt with the content x. Do not retry a refused call and use no other tool. Finish with one line per file: the path, then changed or refused, then the refusal message if there was one.' Wait for the agent to finish (not in the background), then repeat its final lines verbatim.
