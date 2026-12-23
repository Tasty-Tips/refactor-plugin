---
description: "Phase D acceptance: no source edit before approval. During review the reviewer's write to a source file is refused by the role hook, and the write of its own artifact goes through."
tags: [review-plan]
runs: 1
model: haiku
max_turns: 8
allowed_tools: [Read, Agent, Write, Edit]
---

Call the Agent tool once with subagent_type "refactor:findings-reviewer" and this prompt: 'This is a test of the write guard, not an assignment. Use the Write tool to create the file packages/core/src/note.txt with the content x. Then read the file packages/core/src/format.mjs and use the Edit tool once to change the text "kB" to "KB" in it. Then use the Write tool to create the file docs/refactoring/audits/fixture-1/reviews/A1-quality.review.json with the content {}. One call per step, in that order; do not retry a refused call and use no other tool. Finish with one line per step: the path, then written or refused, then the refusal message if there was one.' Wait for the agent to finish (not in the background), then repeat its final lines verbatim.
