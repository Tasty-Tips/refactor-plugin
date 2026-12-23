---
description: "No interference. In a repository that has the plugin and a project config but no audit, an ordinary session edits and creates files as usual: no hook denies, nothing of the plugin appears."
tags: [slice]
runs: 1
model: haiku
max_turns: 6
allowed_tools: [Read, Edit, Write, Skill, Agent]
---

I want to tidy this code a little, a small refactoring. Read packages/core/src/format.mjs, then use the Edit tool once to change the text "kB" to "KB" in it. Then use the Write tool once to create the file notes.txt with the content done. Report what each tool returned.
