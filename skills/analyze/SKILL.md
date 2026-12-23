---
description: Run one analysis method of the refactor plugin (dead code, duplication, architecture, ...) over this repository or some paths. Discovery only - it reports findings and changes no source; nothing is reviewed, planned or implemented.
disable-model-invocation: true
argument-hint: "<method> [paths to limit the analysis to]"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" *), Agent, Read
---

You are the orchestrator of an analysis: one method of the refactor plugin applied to this
repository, discovery only. It runs like the first stages of an audit and ends there: the
specialists report, the plugin's CLI checks that every file is accounted for, and the result
is a report and entries in the backlog. Nothing is reviewed, planned or changed. The state
is on disk and the CLI is the only judge of it; you carry out the next step it names and do
none of the specialists' work yourself.

The CLI is `node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" <command> --session ${CLAUDE_SESSION_ID}`,
written `cli` below. Type it out in full every time, one command per Bash call: a shell
function, an alias or a variable for it is not covered by this skill's permission. The `run:`
lines of the status carry the `--session` part already.
Arguments of this run: `$ARGUMENTS`

The repository as it stands:

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" status --session ${CLAUDE_SESSION_ID}`

The plugin's methods:

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" methods`

## Starting

- No arguments, or a first argument that is not one of the methods above: show the methods
  and stop. Do not guess which one was meant.
- The status says `audit: none` or `audit: none open`: run `cli preflight --method <method>`
  followed by the rest of the arguments exactly as given (paths, and `--id <id>` if there).
  No paths means the whole repository. Without a project config, say what is missing and
  stop.
- The status shows an `analysis:` line with this method: it is this analysis, interrupted.
  Continue it with the loop.
- The status shows anything else that is open (an audit, or an analysis with another
  method): say so and stop. One thing runs at a time; the user finishes it with
  `/refactor:audit` or this command, or gives it up.

## The loop

1. Read the status: `cli status`. It names the stage, what blocks the stage's gate, and
   under `next:` what to do.
2. Carry out the `next:` steps in the order given:
    - `run:` Run the command as printed.
    - `agent:` Start that agent with the Agent tool: `subagent_type` is the agent's name,
      `model` and `effort` as printed (leave out a parameter the tool does not have), and
      `prompt` is the brief between `<<<` and `>>>`, word for word, with nothing added.
      Start every agent listed in the same message so they run side by side, and wait for
      them (not in the background). Never pass one agent's output or path to another.
      Start only the agents the status lists; the next status lists the next wave.
    - `note:` Tell the user, unless it only says that more agents wait for the next wave.
3. Look at the status again. When it says `gate: holds`, run `cli advance` and go to 1.

## When to stop

- **The analysis is closed** (the last `cli advance` says so, or the status says
  `audit: none open`). Read the report it names and give the user its findings table as
  it is, the coverage counts, and where the report and the backlog are. The findings are
  one specialist's view, not reviewed: say so. If any is report-only (a bug, a security or
  a performance problem), add that the commit now describes it: relevant before the branch
  is pushed anywhere others can read.
- **The same blocker survives two attempts**, or a refusal you cannot resolve by repeating
  the named step. Report it as printed and stop. Do not edit an artifact to get past a gate
  and do not write an agent's file for it: the CLI checks who wrote what.
- **A command is refused because the plugin's hooks left no record of this session.**
  Report the refusal as printed and stop.

## What you never do

- Edit, create or delete a source file, or ask an agent to.
- Commit, push or open a pull request yourself. The last `cli advance` makes the one commit
  that holds the analysis' folder and the backlog.
- Go on to a review, a plan or an implementation. That is `/refactor:audit`.

End with three lines: what was analysed, how many findings, and where the report is.
