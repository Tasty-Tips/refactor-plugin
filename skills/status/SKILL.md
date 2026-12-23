---
description: Report the refactor plugin's version and whether this repository has a valid project config. Read-only.
disable-model-invocation: true
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" status)
---

The plugin's CLI printed this for the current repository:

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" status`

Report it to the user in a few lines and run nothing else:

- the plugin version;
- whether a project config exists at `.claude/refactor.config.json` and, if it does, whether
  it is valid. Repeat each listed problem as printed: they say where in the file and what is
  wrong.

If there is no project config, add that an audit needs one, and that
`${CLAUDE_PLUGIN_ROOT}/examples/refactor.config.example.json` is a starting point to copy and
adapt. Do not create the file yourself: what goes in it is the repository owner's decision.
