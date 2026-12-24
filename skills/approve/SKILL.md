---
description: Approve the plan a refactoring audit presented, by its digest. Only you can run this. It authorises the implementer to change exactly the approved work packages.
disable-model-invocation: true
argument-hint: <digest>
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" status)
---

The user typed `/refactor:approve $ARGUMENTS`. The plugin's hook has dealt with it already:
it recorded the approval, or it refused and said why. You record nothing and decide nothing.
The audit as it stands now:

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" status`

Report from the `approval:` line alone:

- `approval: recorded for digest ...`: say which digest, initiatives and work packages are
  approved, and that `/refactor:audit` continues with the implementation; typing `/clear`
  first gives it a small context, and everything it needs is on disk.
- `approval: none`, or a record that "no longer holds": say that nothing is approved, give
  the reason if the status states one, and that `/refactor:audit` presents the plan again.

Do nothing else: no other command, no file, no implementation.
