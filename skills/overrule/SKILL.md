---
description: Overrule the verifier's fail of a work package of a refactoring audit, with your reason. Only you can run this. The change is committed as it stands once your checks pass on it, and the report says so.
disable-model-invocation: true
argument-hint: <work package> <reason>
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" status)
---

The user typed `/refactor:overrule $ARGUMENTS`. The plugin's hook has dealt with it already:
it recorded the decision, or it refused and said why. You record nothing and decide nothing.
The audit as it stands now:

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" status`

Report from the hook's message and the status alone:

- The hook said the verifier's fail is overruled: say for which work package, that it holds
  for the change exactly as it stands (a revised change is verified again), and that
  `/refactor:audit` runs the checks on it and commits it.
- The prompt was blocked: say that nothing was decided, and the reason if one was given.

Do nothing else: no other command, no file, no edit.
