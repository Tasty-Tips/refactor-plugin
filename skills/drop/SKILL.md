---
description: Give an approved work package of a refactoring audit up, with your reason, or decline the whole plan while it waits for your approval (`plan` in place of the work package). Only you can run this. A work package's uncommitted change is kept as a diff and undone; work packages that depend on it go with it.
disable-model-invocation: true
argument-hint: <work package | plan> <reason>
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" status)
---

The user typed `/refactor:drop $ARGUMENTS`. The plugin's hook has dealt with it already: it
recorded the decision, or it refused and said why. You record nothing and decide nothing.
The audit as it stands now:

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" status`

Report from the hook's message and the status alone:

- The hook said the work package is given up: say which work packages, and that
  `/refactor:audit` sets them aside (the change is kept as a diff in the audit's evidence
  and taken out of the working tree) and goes on with what is left.
- The hook said the plan is declined as a whole: say that nothing is approved and no source
  changes, and that `/refactor:audit` closes the audit (the closing checks, the report,
  the findings into the backlog, one commit of the audit's folder).
- The prompt was blocked, or the status shows no dropped work package: say that nothing was
  decided, and the reason if one was given.

Do nothing else: no other command, no file, no edit.
