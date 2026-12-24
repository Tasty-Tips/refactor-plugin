---
description: Take autonomous mode back from a refactoring audit you granted it to. Only you can run this. From then on every decision waits for you; what was committed stays.
disable-model-invocation: true
argument-hint: <audit id>
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" status)
---

The user typed `/refactor:revoke $ARGUMENTS`. The plugin's hook has dealt with it already: it
revoked the grant, or it refused and said why. You record nothing and decide nothing.
The audit as it stands now:

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" status`

Report from the hook's message and the status alone:

- The hook said autonomous mode is revoked: say so, and what the status names next. When the
  plan was approved by delegation, the status prints the `/refactor:approve` command with
  which the user takes that approval over; without it the audit does not go on.
- The prompt was blocked: say that nothing changed, and the reason.

Do nothing else: no other command, no file, no edit.
