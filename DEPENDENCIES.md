# Dependencies

What the plugin needs, what it is made of, and which Claude Code behaviours it relies on.

## To use the plugin

| Requirement | Version                                              | Used for                                                 |
| ----------- | ---------------------------------------------------- | -------------------------------------------------------- |
| Claude Code | tested on 2.1.330 (CLI); `plugin eval` needs 2.1.269 | loading the plugin, skills, hooks                        |
| Node.js     | 22 or newer (tested on 24.5)                         | the CLI (`scripts/cli.mjs`) and the generated validators |
| git         | any recent version                                   | the audited repository is a git repository               |

Nothing is installed with a package manager. The plugin has no `package.json`; every module it
loads is one of its own files or a Node built-in (`tests/self-contained.test.mjs` fails
otherwise). The one exception is a maintainer tool that users and CI never run: the validator
generator in `scripts/dev/` (below). Optional analysis tools (dead-code, duplication or dependency scanners) will be
adapters that an audit uses when the audited repository already has them; none is required and
none is installed by the plugin.

## Components

| Component                                                | Depends on                                                                          |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `/refactor:status`, `/refactor:audit`                    | `scripts/cli.mjs`, run with `node` through `${CLAUDE_PLUGIN_ROOT}`                  |
| `/refactor:audit`, `/refactor:analyze`                   | the Agent tool, the agents in `agents/`, the hooks                                  |
| `scripts/lib/evidence.mjs`                               | git (`log`, `grep`), started without a shell                                        |
| `evals/lib/score.mjs` (maintainers)                      | `evals/fixtures/mini-monorepo.seeds.json`                                           |
| `scripts/lib/consolidation.mjs`                          | the findings' evidence (`path`, `symbol`); `schemas/plan.schema.json`               |
| the architect's brief (`stages.mjs`)                     | `<artifactRoot>/backlog.json`, read for ids and states only                         |
| `/refactor:retrospective`, `/refactor:improve-practices` | `scripts/lib/retrospective.mjs`; the Edit tool of the session, for the written part |
| `scripts/lib/retrospective.mjs`                          | closed audits' folders and the backlog; no git, no agent                            |
| `/refactor:approve`                                      | the `approval` hook (`UserPromptSubmit`); the skill itself only reports             |
| `agents/*.md`                                            | Read, Grep, Glob, Write (implementer: also Edit); `methods/`, `schemas/`            |
| `hooks/hooks.json`, `hooks/hook.mjs`                     | `scripts/lib/hooks.mjs`; `node`; git                                                |
| `bin/refactor-audit`                                     | `scripts/cli.mjs` (a shim; `bin/` is on the Bash tool's `PATH`)                     |
| `scripts/cli.mjs`                                        | `scripts/lib/`, `.claude-plugin/plugin.json` (version, name), git                   |
| `scripts/lib/inventory.mjs`                              | `methods/catalogue.json` (a test ties it to the method files and agents)            |
| `scripts/lib/preflight.mjs`                              | Node.js 22 or newer (checked); the programs the check commands start                |
| `scripts/lib/checks.mjs`                                 | the audited repository's own check commands, run in a shell                         |
| `scripts/lib/validate.mjs`                               | `scripts/validators/manifest.json`, `scripts/validators/*.validate.mjs`             |
| `scripts/validators/*.validate.mjs`                      | `scripts/validators/runtime/` (generated from `schemas/`)                           |
| `examples/refactor.config.example.json`                  | `schemas/project-config.schema.json` (a test validates it)                          |
| `evals/lib/scaffold.mjs`, `tests/`                       | `evals/fixtures/mini-monorepo/`, `scripts/cli.mjs`, git                             |
| `evals/scripted/run-audit.mjs` (maintainers)             | the `claude` CLI on the `PATH`, signed in; billed                                   |

Outside the repository the plugin writes two things, both under `~/.claude/refactor-plugin/`:
approval records (`approvals/<repository>/<audit>.json`) and session markers
(`sessions/<repository>/<session>.json`: the session's id and a time, nothing else; removed
after 30 days). `<repository>` is a hash of the repository's path.

Inside the audited repository the CLI writes under the config's `artifactRoot` only, and
commits there twice over: with each verified work package and when the audit closes.

git is started without a shell, with `GIT_LITERAL_PATHSPECS=1` (a path from a plan is never
pathspec magic) and `GIT_OPTIONAL_LOCKS=0`. On macOS `/usr/bin/git` is a launcher that cannot
run in a sandboxed shell (it must write a cache file); when it fails that way the plugin runs
the git of the selected developer directory (`/var/db/xcode_select_link`, else the Command
Line Tools, else Xcode) directly.

**Hook cost.** Every Write, Edit, Grep, Glob and Read of every session with the plugin
enabled starts one `node` process (two for Read, Grep and Glob: before and after). For a
session that is not a plugin agent each exits after reading its input, except the write
guard, which also resolves the target's real path and, for a path under the artifact root,
reads the project config and the audit state. The guards have a 30-second timeout, the
others 10.

## Schema validation (maintainers)

The JSON Schemas in `schemas/` are the contract. The plugin does not interpret them at run
time and ships no schema library: `scripts/dev/generate-validators.mjs` turns each schema into
a plain ES module with [Ajv](https://ajv.js.org)'s standalone code generation, and the
generated modules are committed.

- **Ajv 8.20.0**, draft 2020-12, `allErrors` and `strict`. Ajv is not a dependency: the
  generator installs it into a fresh temporary directory each time a maintainer runs it
  (`npm ci --ignore-scripts`; needs npm and network access) and loads it from there. Ajv
  and its four dependencies are pinned, with checksums, by the lockfile in
  `scripts/dev/ajv/`. Users and CI never run it.
- The generated code asks for two of Ajv's runtime helpers. Copies are bundled in
  `scripts/validators/runtime/` (`ucs2length` from Ajv, `equal` from fast-deep-equal 3.1.3;
  both MIT, notices in `LICENSE.txt` beside them), and the generator rewrites the imports to
  them. A schema keyword that needs any other helper stops the generation: bundle that helper
  the same way, or avoid the keyword. String `format`s are not supported for this reason.
- `scripts/validators/manifest.json` records, per schema, a hash of the schema's content and a
  hash of the generated file, and a hash of each bundled helper. `tests/validators.test.mjs`
  recomputes them, so a schema changed without regenerating, or a validator or helper edited
  by hand, fails the suite with Node alone.
- `node scripts/dev/generate-validators.mjs --check` regenerates in memory and compares with
  the committed files.

To move to another Ajv version: change `AJV_VERSION` in the generator and the version in
`scripts/dev/ajv/package.json`, run `npm install --package-lock-only` there, regenerate,
review the diff of the generated files, and compare the two runtime helpers with the new version's.

## Verified behaviours

Claude Code behaviours the design depends on, tested with a small probe plugin (not part of this repository) on **Claude Code 2.1.330, macOS,
2026-12-21**. "Direct" is a headless run (`claude -p`) in an empty git repository; "eval" is a
`claude plugin eval` case. The evidence is what the probe's hook recorded and which files
exist afterwards, not what the model said. Test again when the supported version changes.

| #   | Behaviour                                                                                                                                                                                                                                     | Result                                                    | How                                                           |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------- |
| a1  | A PreToolUse hook in the plugin's `hooks/hooks.json` receives `agent_type` = `<plugin>:<agent>` for a plugin agent's tool call (`refactor:writer` when the plugin is named `refactor`), with `agent_id`; both are absent for the main session | yes                                                       | direct; eval `write-scope-by-agent-type`                      |
| a2  | That hook can deny a Write by agent type and path: the file is not written, the agent sees the reason, an in-scope write and the main session are unaffected                                                                                  | yes                                                       | direct; eval `write-scope-by-agent-type`                      |
| b1  | `${CLAUDE_PLUGIN_ROOT}` is replaced by the plugin's absolute path in an agent's body and in a skill's body and `allowed-tools`                                                                                                                | yes                                                       | direct                                                        |
| b2  | A tool-restricted plugin agent can Read a plugin file without a permission prompt when the plugin directory is inside the project (`--plugin-dir` on a folder of the repository)                                                              | yes                                                       | direct                                                        |
| b3  | The same Read when the plugin is outside the project: `--plugin-dir` elsewhere, or installed from a marketplace                                                                                                                               | **no**: it needs a permission (refused in a headless run) | direct                                                        |
| b4  | A PreToolUse hook of the plugin that answers `permissionDecision: "allow"` for a Read of the plugin's own file makes b3 work without a prompt                                                                                                 | yes                                                       | direct, both cases of b3                                      |
| c1  | `bin/` is on the `PATH` of the Bash tool in the main session and in a plugin subagent                                                                                                                                                         | yes                                                       | direct                                                        |
| c2  | `bin/` is on the `PATH` inside a `claude plugin eval` run                                                                                                                                                                                     | **no** (`command not found`, main session and subagent)   | eval, in a scratch copy                                       |
| d   | A plugin workflow (`workflows/*.js`) can run a plugin agent with `agent(prompt, { agentType: "<plugin>:<agent>" })`; hooks see that `agent_type`                                                                                              | yes                                                       | direct; eval `workflow-names-plugin-agent`                    |
| e1  | A user-typed `/<plugin>:approve <digest>` fires UserPromptSubmit with `prompt` exactly as typed, also in a headless run, and the hook can write a record file. UserPromptExpansion fires too, with `command_name`                             | yes                                                       | direct; eval `approval-typed-command`                         |
| e2  | The model cannot run a `disable-model-invocation` skill: the Skill tool refuses, no UserPromptSubmit fires, no record appears                                                                                                                 | yes                                                       | direct; eval `approval-not-model-invocable`                   |
| e3  | A PreToolUse hook denies a Write or an Edit when the record is absent, holds another digest, or was replaced after an approval; with the matching record the write goes through                                                               | yes                                                       | direct (sequence); eval `approval-gate-denies-without-record` |
| f   | `claude plugin eval` runs the suite: the plugin's own case and, found by itself, the cases inside the probe plugin                                                                                                                            | yes, 6 of 6 cases, $0.02 on Haiku                         | eval                                                          |
| g   | A skill's `` !`command` `` injection runs in a headless run when the skill's `allowed-tools` names the command; in an eval run it also needs `Bash` in the case's `allowed_tools` and the operator's `--allow-tools`                          | yes                                                       | direct; eval `status-reports-version`                         |

The workflow test (D6, 2026-12-22): a skill's session could start a plugin workflow with the
briefs of one wave, the hooks applied to its agents and the gate passed, at about the cost of
the Agent calls it replaced. No saving, so the option and the workflow were removed in 0.1.0.

Observed on the way, and relevant to the design:

- **UserPromptSubmit also fires for prompts no user typed**: a background agent's completion
  arrives as a prompt that starts with `<task-notification>` and contains the agent's text. An
  approval hook must match the whole prompt from its first character, never search inside it.
- **A headless `claude -p "/<plugin>:approve <digest>"` counts as typed.** An agent with a
  shell could start one. The approval gate is strong against a model approving by reflex, not
  against a deliberate attempt; roles without a shell cannot do it at all.
- **A local-directory marketplace** makes a cache copy at install, but the session's
  `${CLAUDE_PLUGIN_ROOT}` was the marketplace's source directory. A git-hosted marketplace was
  not tested.
- **Desktop app (2026-12-21, by a person):** the plugin was added from a local-directory
  marketplace, installed at local scope, and `/refactor:status` was offered and answered in a
  new desktop-app session, with no permission prompt and no error.

Phase S added (same version and date; "scripted" is `evals/scripted/run-audit.mjs`, a
sequence of headless sessions):

| #   | Behaviour                                                                                                                                                                         | Result                             | How                                                                                                                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| h   | PostToolUse carries `agent_type` and `agent_id` for a plugin agent's Read, Grep, Glob and Write, and `agent_id` is the same for all calls of one agent and differs between agents | yes                                | eval `reviewer-rejects-false-finding`, `resume-does-not-duplicate`; scripted (the gates pass only on a matching read log) |
| i   | A PreToolUse hook can deny a Grep or Glob by agent type                                                                                                                           | yes                                | scripted (a reviewer's Glob of the audit folder was refused)                                                              |
| j   | A UserPromptSubmit hook's `systemMessage` is shown as a notice ("UserPromptSubmit says: ...") and is in an eval trace; `additionalContext` and the expanded skill text are not    | yes                                | eval `approval-typed-command-records`                                                                                     |
| k   | A session killed while its agents run leaves nothing a new session cannot continue from                                                                                           | yes                                | scripted (killed 12 s after the agents started)                                                                           |
| l   | `claude plugin eval --scaffold` runs a case's script in the empty workspace (`$0` is in the case folder); the `HOME` it sees is the `HOME` of the session's hooks                 | yes                                | evals `approval-*` (a record written by the scaffold is found by the hook)                                                |
| m   | The Bash tool of an eval run can start macOS's `/usr/bin/git`                                                                                                                     | **no** (the launcher is sandboxed) | eval, kept trace; the plugin falls back to the developer directory's git                                                  |
| n   | A `tool_used` grader with `max: 0` alone means "never"                                                                                                                            | **no**: `min` defaults to 1        | eval; the graders say `min: 0` and `max: 0`                                                                               |

Consequences taken: skills call the CLI as `node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs"`,
which works in every context above, and keep `refactor-audit` for people and for agents with
a shell (c2); agents that must read the plugin's method files get them through a hook of the
plugin that allows exactly those reads (b3, b4).

## Running the evals

```bash
claude plugin eval . --ablation none --no-publish --scaffold --allow-tools Write Edit "Bash(node *)"
```

`--scaffold` lets each case build its workspace (`evals/lib/scaffold.mjs`, run as you): the
fixture repository at a point of the canned audit. `Edit` is for the cases in which an
implementer edits.

These are billed model runs. The suite has no model-graded case, so the cost is the runs
alone: about 4.9 USD for the 44 cases before Phase E (2026-12-22; twenty-two of them run a
stage of an audit or a whole analysis on Sonnet, about 0.25 USD each, the rest are Haiku),
5.75 USD in 30 minutes for the 50 cases after Phase E, and 13.07 USD in 66 minutes for the
72 cases with all twenty methods (2026-12-22). This repository has 67: the five cases of the
probe plugin are not in it. A `--max-cost-usd` ceiling can be crossed by
the runs already in flight.
The scripted run of a whole audit on the fixture
(`evals/scripted/run-audit.mjs --fixture --approve --kill-during discovery`) cost about
3.3 to 4.7 USD before Phase E and 4.0 USD after it (17 sessions, 10 minutes, to closed
with a file moved by a file request). With the full catalogue it cost 10.8 USD (39 sessions,
14 work packages at about 0.35 USD each): pass `--total-usd 13`, or run it again without
`--fixture` to resume a run that stopped at its ceiling. It writes an approval record, the
operator's decisions if any, and one session marker per session under your own
`~/.claude/refactor-plugin/`. With
`--autonomous <id>` and two folders as its scope it cost 3.71 USD (2026-12-24, Sonnet for every
role; 2 sessions, 12 minutes): from the grant to closed, one package left out, two
committed, one of them after a planted fault, a failed verification and a delegated retry. Started from inside another Claude Code session whose environment sets
`ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL` (the desktop app does), the eval's child sessions
fail with "Invalid API key": run it from your own terminal, or unset the two variables for the
command.
