# refactor

A Claude Code plugin for repository-wide refactoring audits: independent horizontal and
vertical discovery with coverage tracking, cross-review of every finding, a plan the operator
approves (or, if you grant it, agents decide on), verified implementation in bounded work packages, and a retrospective.

**Status:** 0.4.1. Every stage of an audit runs end to end and the bookkeeping
is complete: preflight, inventory, assignments, derived coverage, a sealed state, a backlog
across audits and generated documents. Discovery has twenty methods, each with seeded
defects to prove it on, and can be run one method at a time (`/refactor:analyze`). Review and planning are
complete: a rejection carries its reason, one cause found twice is merged, recommendations
that exclude each other are left to you as a conflict, and the plan comes in a recommended
and an optional group. Bugs, security and performance problems are reported and never
planned. What changed: [CHANGELOG.md](CHANGELOG.md).
It has run one pilot on a real repository to the approval gate; implementation has run on
the fixture only. Use it on a branch you can throw away.

The plugin is self-contained: there is nothing to install beyond Claude Code and Node.js 22 or
newer. The code it runs imports only its own files and Node built-ins. It holds no code, names or
configuration of any audited repository; those stay in the repository being audited.
Requirements, what was tested and on which versions: [DEPENDENCIES.md](DEPENDENCIES.md).

## Install

You need Claude Code 2.1.275 or newer, Node.js 22 or newer and git. This repository is the
plugin and its own marketplace, named `tastytips` (`.claude-plugin/marketplace.json`).

In Claude Code, in any project:

```text
/plugin install refactor --marketplace Tasty-Tips/refactor-plugin
```

or from a shell, in two steps (a local checkout's path works in place of
`Tasty-Tips/refactor-plugin`):

```bash
claude plugin marketplace add Tasty-Tips/refactor-plugin
```

```bash
claude plugin install refactor@tastytips
```

Both install for you, in every project (user scope). Add `--scope project` to the second
command to write the plugin into the project's `.claude/settings.json` for the whole team,
or `--scope local` for yourself in this project only. Start a new session (or run
`/reload-plugins`), then check:

```text
/refactor:status
```

It answers with the plugin's version and says whether the repository has a project config.
For a first audit go on with [First audit](#first-audit).

For one session without installing, from a checkout that contains the plugin (not in the
desktop app, which has no `--plugin-dir`):

```bash
claude --plugin-dir path/to/refactor-plugin
```

### Upgrade and remove

```bash
claude plugin marketplace update tastytips
```

```bash
claude plugin update refactor@tastytips
```

An installed plugin is a copy of one version: a change in the repository reaches you only
through these two commands and a new session, and only when the version in
`.claude-plugin/plugin.json` was raised. What changed is in [CHANGELOG.md](CHANGELOG.md).
Claude Code has no per-project version pin, so an audit records the plugin version and a
fingerprint of the plugin's files at preflight. **Close or finish an open audit before you
upgrade**: an audit refuses to go on under another plugin version (see
[Troubleshooting](#troubleshooting)).

Remove with `claude plugin uninstall refactor@tastytips`. The approval and session
records under `~/.claude/refactor-plugin/` are left; delete the folder when no audit is
open.

## First audit

From nothing to a plan you can read, in a repository that has never been audited:

1. **Write the project config**, `.claude/refactor.config.json` at the repository's root.
   The smallest one that works:

    ```json
    {
        "schemaVersion": 1,
        "artifactRoot": "docs/refactoring"
    }
    ```

    `artifactRoot` is a folder of its own that audits write into; it need not exist yet.
    Add `checks` (your lint, type and test commands) before you let an audit change code,
    and `conventions` (the files that say how the repository wants things done) for better
    findings: [Project config](#project-config). **Commit it**: an audit starts from a
    clean working tree.

2. **Check**: `/refactor:status` says `project config: .claude/refactor.config.json, valid`
   and `audit: none`.

3. **Try one method on one folder first.** It ends after discovery and costs little:

    ```text
    /refactor:analyze dead-code-analysis src/some/folder
    ```

    It asks for permission to run the plugin's CLI and to start agents, creates the branch
    `refactor/<audit-id>` when you are on the base branch, and ends with a `report.md` in
    `<artifactRoot>/audits/<audit-id>/`: the findings with where they are, and which files
    were examined. No source file changes. The methods: `refactor-audit methods`, or the
    table under [What an audit does](#what-an-audit-does).

4. **Run an audit of one application or package group** (not a large repository whole:
   [How much to audit at once](#what-an-audit-does)):

    ```text
    /refactor:audit apps/some-app
    ```

    It runs preflight, reconnaissance, discovery, review and consolidation, and stops with
    a plan and a digest. A session that ends on the way is continued by typing
    `/refactor:audit` again. Nothing in your source has changed at that point.

5. **Decide.** Read `plan.md` and `summary.md` in the audit's folder. Then one of:
    - approve what was put forward: type `/refactor:approve <digest>` exactly as printed,
      as the whole message, and `/refactor:audit` to have it implemented, one verified
      commit per work package, on the audit's branch, never pushed;
    - put forward less: ask for `--select <id,id>` and approve that digest;
    - decline it all: type `/refactor:drop plan <reason>`, then `/refactor:audit`. The
      audit closes, its findings go into the backlog, and no source changes.

What it costs depends on the size of the scope and the models in the config; the pilot's
numbers are under "How much to audit at once". To give an audit up before it has a plan:
[Troubleshooting](#troubleshooting), "Giving an audit up".

## Use

| Command                                          | What it does                                                                                                                          |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `/refactor:status`                               | Reports the plugin version, the project config and, when an audit is open, its stage and what blocks it. Changes nothing.             |
| `/refactor:audit [paths]`                        | Starts an audit, or continues the open one from its state on disk. Stops when the plan is ready for your approval.                    |
| `/refactor:audit --autonomous --id <id> [paths]` | Grants this one audit autonomous mode: agents decide where it would wait for you. See "Autonomous mode". Typed as the whole message.  |
| `/refactor:revoke <audit id>`                    | Takes that grant back. Only you can run it, typed as the whole message.                                                               |
| `/refactor:approve <digest>`                     | Approves the plan the audit presented. Only you can run it: type it yourself, exactly as the audit printed it, as the whole message.  |
| `/refactor:analyze <method> [paths]`             | Runs one method's discovery on the paths and stops: findings and coverage in a report, nothing reviewed, planned or changed.          |
| `/refactor:drop <WP> <reason>`                   | Gives an approved work package up, and those that depend on it. Only you can run it, typed as the whole message.                      |
| `/refactor:drop plan <reason>`                   | At the approval gate: declines the whole plan. The audit closes with its findings in the backlog and no source changed.               |
| `/refactor:overrule <WP> <reason>`               | Commits the change a verifier failed, as it stands, once your checks pass on it. Only you can run it, typed as the whole message.     |
| `/refactor:retrospective [audit id]`             | Looks back on a closed audit (the last one): the numbers from its artifacts, then a judgement with proposed changes. Changes no rule. |
| `/refactor:improve-practices`                    | From all closed audits: which causes keep coming back, then proposals for this repository's practices. Changes no rule.               |

No skill starts on its own: every skill is user-invoked (`disable-model-invocation`).

### What an audit does

An audit is a folder, `<artifactRoot>/audits/<audit-id>/`, and a sequence of stages. The
plugin's CLI owns the state and decides when a stage is done, from the files, git and a log
of what each agent opened and wrote; what an agent says it did counts for nothing. A session
can end at any point: `/refactor:audit` in a new session continues from the folder alone.

What the folder holds:

| File                                                      | What it is                                                                                           | Written by           |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------- |
| `state.json`                                              | The stage, its history, the baseline, the work packages. Sealed: an edit by hand is refused          | the CLI              |
| `preflight.json`                                          | What the audit started from: commit, branch, plugin, tools, checks, branches in flight, backlog      | the CLI              |
| `inventory.json`                                          | Every tracked file of the scope: its category, package, language and size; or why it is left out     | the CLI              |
| `reconnaissance/`                                         | Shared evidence from git for every specialist: change frequency, co-change, markers, suppressions    | the CLI              |
| `assignments.json`, `assignments/`                        | Who looks at what: one assignment per specialist, with the list of its files and the methods of each | the CLI              |
| `discoveries/`, `reviews/`, `plan.json`, `verifications/` | Findings, reviews, the plan, the verdicts                                                            | the agents, one each |
| `requests/`                                               | An implementer's requests to have files of its work package deleted or moved                         | the implementer      |
| `evidence/packages/`                                      | Per work package: the diff that was checked, the check output, the diff of a dropped change          | the CLI              |
| `coverage.json`                                           | Per file, method and assignment: examined, covered otherwise, excepted, pending or unaccounted       | the CLI, derived     |
| `summary.md`, `plan.md`, `report.md`                      | The same facts to read: regenerated at every stage, never a source                                   | the CLI, derived     |
| `read-log.jsonl`                                          | What each agent opened and wrote                                                                     | the hooks            |

Beside the audits, `<artifactRoot>/backlog.json` (and `backlog.md`) keeps every finding of
every closed audit, one item per finding however often it is found again, with what became
of it. The next audit's preflight reads it. `backlog.json` has one line per item, so that a
changed item is one changed line in git.

A finding fixed in an ordinary commit stays open there until you record it:
`refactor-audit backlog resolve <id>... --commit <sha>`. The item becomes `resolved`
(`verified` means that an audit's verifier passed the fix) and stays so until a later audit
finds it again, which opens it again. The command is refused while an audit is open, and it
does not commit. Name a commit that will stay in the history: after a squash merge, the merged
one. Versions before 0.5.0 cannot read a backlog with a finding recorded this way.

After an audit has closed, two more documents can be written: `retrospective.md` in its
folder (`/refactor:retrospective`) and `practices.md` beside the backlog
(`/refactor:improve-practices`). Each has a part the CLI generates and replaces and, under
its last heading (`## Judgement`, `## Proposals`), a part that is written once and kept.
Neither is committed for you, and neither changes a convention, a check, the config or
source: a proposal is carried out by you, or not at all.

| Stage          | What happens                                                                                                                                                                                                                                 | The stage is done when                                                                                                    |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Preflight      | Clean tree required; the base commit, the plugin, the tools your checks need, a baseline of your check commands and the branches with work in flight are recorded; a branch `refactor/<audit-id>` is created when you are on the base branch | The state and the preflight record are valid                                                                              |
| Reconnaissance | Inventory from `git ls-files`, each file with a category or a reason it is left out; assignments per method kind, divided by directory when the scope is large; shared evidence from the repository's history                                | Every file a method applies to is in an assignment, both documents are what the CLI derives, and the evidence files exist |
| Discovery      | One specialist per assignment, in parallel, none sees another's work; each writes one findings file                                                                                                                                          | Every findings file is valid, written by its own agent, and accounts for every file it was given                          |
| Review         | A fresh reviewer per findings file checks every finding against the code: accept, reject with a reason, or merge into another finding of the same file                                                                                       | Every finding has a decision, by a reviewer that saw no other assignment's findings                                       |
| Consolidation  | An architect, the first to see all assignments together, merges findings with one cause, records recommendations that exclude each other as conflicts, and groups the rest into initiatives and bounded work packages                        | The plan is valid, plans only accepted findings, and says of every pair of findings on the same code what they are        |
| Approval       | The plan is presented with a digest: what is recommended, what is optional, every conflict with its options. The run stops                                                                                                                   | You typed `/refactor:approve <digest>` and it still matches the plan, the branch and the history                          |
| Implementation | One implementer changes one work package, inside its paths; the CLI runs your checks                                                                                                                                                         | The change stays inside the package and no check that passed at the baseline fails                                        |
| Verification   | An independent verifier judges the diff and the check results                                                                                                                                                                                | A pass for exactly the diff that was checked: then, and only then, one commit                                             |
| Close          | Your checks run once more against the baseline; the report is generated; the findings go into the backlog; the audit's folder is committed                                                                                                   | No check regressed                                                                                                        |

Implementation and verification repeat per approved work package. A failed verification
commits nothing: the record is set aside and the implementer is sent back to it.

**Implementation and verification.** What the stages after your approval guarantee:

- _One work package at a time, in the order the plan's dependencies give, each from a
  clean working tree._ A session that
  ends anywhere is continued from the state: a committed work package is not done again.
- _Deleting and moving files._ An implementer has no shell and cannot remove or rename a
  file. It writes a request (`requests/<work package>.files.json`: `delete` and `move`
  operations); the CLI carries it out at the package's check, after it has checked every
  path against the package's approved paths, and records each file as that implementer's
  change. A request names files git tracks or files that implementer wrote in the work
  package: never a symbolic link, a file git ignores, or a place below a file or a link;
  a move never overwrites. A request that reaches anywhere else changes nothing and is
  sent back; an empty one withdraws it.
- _A failed check says why._ The verifier and the implementer read the end of each check's
  output and, of a check that failed, the lines further up that name an error; the whole
  output is in the audit's `work/` folder, which git ignores (agents' briefs are there too).
- _The diff of record is the one after your checks._ A check that rewrites files (a
  formatter) may reformat what the work package changed; the verifier judges the result,
  and exactly that is committed. A check that changes any other file is refused.
- _A verifier's verdict is settled, pass or fail._ `package settle` commits a pass. A fail
  commits nothing, sets the record aside and sends the work package back; the same change
  is not accepted again.
- _Work that cannot be finished is yours to end._ When a work package keeps failing, the
  status names two commands only you can type. `/refactor:drop <WP> <reason>` gives it up:
  what the implementer changed is kept as a diff in the audit's evidence (binary content
  included) and taken out of the working tree, a file somebody else changed under the same
  paths is left alone and named, the work packages that depend on it go with it, the finding stays in the
  backlog as validated, and nothing that was committed is undone. `/refactor:overrule <WP>
<reason>` commits the change a verifier failed: it holds for exactly that change (a
  revised one is verified again), your checks still have to pass, and there is no such
  command for a change your checks fail. Both are in the report, with your reason.
- _When every approved work package is verified or dropped, the audit closes._

**Review and plan.** What the stages between discovery and your approval guarantee:

- _A rejection has a reason._ A reviewer that rejects a finding names why
  (`contradicted-by-code`, `intended`, `unsupported`, `no-benefit`, `out-of-scope`) beside
  what it found; the report lists every rejection with both, and the backlog keeps the
  finding as rejected.
- _One cause is one finding._ Two methods or two assignments can report the same defect;
  each reviewer sees one assignment, so the architect merges them in the plan's
  `consolidation`. The plan holds the finding that was kept, the plan document and the
  report list what was merged into it and why, and the backlog has one item with both as
  its sources.
- _What is reported only is never planned._ A bug, a security or a performance problem is
  `report-only` and has a severity. The CLI refuses a plan that names one in an initiative
  or a work package, and every work package names the findings it answers. The security and
  performance methods can report nothing else, and a reviewer can turn a finding
  into a report-only one (or merge it into one), never the other way round. The summary and the report list them
  first by severity, under "Reported only"; repair them at once and on their own.
- _Prevention is proposed, not done._ An initiative says what would have kept its cause from
  arising (a type, a check, shared code, a test, documentation, an instruction). You see
  it with the digest; it is no part of the work you approve.
- _A conflict is yours to decide._ Two true findings can recommend things that exclude each
  other. The plan records them as a conflict with its options. No option is ever
  recommended, no initiative may carry one side of a conflict without being one of its
  options, and a selection holds at most one option of a conflict: you decide by naming a
  selection (`digest --select`), and what you were shown is part of the digest you type.
- _Nothing on the same code is passed over._ The CLI finds the accepted findings that cite
  the same symbol of the same file and refuses a plan that does not say of each pair
  whether it is a merge, a conflict or distinct (with the reason).
- _Recommended and optional._ An initiative is in one of two groups. Without a selection
  the recommended group is put forward; `--select <id,id>` puts forward any other.
- _A selection holds together or has no digest._ Every work package a selected one depends
  on must be selected too, also across initiatives. A refused selection withdraws whatever
  was put forward before it, so there is nothing to approve until a plan is presented again.

**Categories and methods.** A file is source, test, manifest, config, migration,
documentation, asset or other, by its path and name. A method applies to some categories,
and a method of one technology only to files of packages that use it: a manifest in the
file's directory or above it declares one of the technology's packages, or the file is in
its language, or the project config's `technologies` says so (`methods/catalogue.json`;
`refactor-audit methods` lists them):

| Method                    | Kind                 | Applies to                          | Looks for                                                                            |
| ------------------------- | -------------------- | ----------------------------------- | ------------------------------------------------------------------------------------ |
| `architecture-analysis`   | quality              | source, manifest                    | Dependencies against the documented direction, cycles, leaked internals              |
| `complexity-analysis`     | quality              | source                              | Code whose control flow is harder than its job                                       |
| `consistency-analysis`    | quality              | source, test                        | One thing done two ways against a convention the repository documents                |
| `dead-code-analysis`      | quality              | source, manifest                    | Code and dependencies nothing reaches                                                |
| `dependency-analysis`     | quality              | source, manifest                    | Packages unused, undeclared, declared in the wrong table, or doing one job twice     |
| `documentation-analysis`  | quality              | documentation                       | Instructions that no longer work, statements the code contradicts, missing reasons   |
| `duplication-analysis`    | quality              | source, test                        | The same knowledge written twice                                                     |
| `observability-analysis`  | quality              | source                              | Errors that lose their cause, logs that cannot be followed                           |
| `performance-analysis`    | quality, report only | source                              | Work that grows faster than its input needs                                          |
| `security-analysis`       | quality, report only | source, config, migration, manifest | Untrusted input that is interpreted, missing permission checks, secrets, wide rights |
| `technology-evaluation`   | quality              | source, manifest                    | Hand-written code the platform offers; alternatives weighed with their cost          |
| `test-quality-analysis`   | quality              | test                                | Tests that cannot fail or that restate the code                                      |
| `type-safety-analysis`    | quality              | source                              | Data from outside trusted without a check; escapes from the type system              |
| `api-analysis`            | domain               | source, with an HTTP framework      | Undeclared inputs, uneven answers, logic in the wrong layer                          |
| `background-job-analysis` | domain               | source, with a queue or scheduler   | Jobs that do harm when repeated, late, doubled or lost                               |
| `build-tooling-analysis`  | domain               | config, manifest                    | Checks that cannot fail, settings kept in several places                             |
| `monorepo-analysis`       | domain               | source, manifest, config            | Workspace boundaries and declared dependencies                                       |
| `postgres-analysis`       | domain               | source, migration, with PostgreSQL  | Queries per row, rules no constraint holds, one rule in several places               |
| `react-analysis`          | domain               | source, with React                  | State kept twice, effects that synchronise nothing, mixed components                 |
| `react-native-analysis`   | domain               | source, config, with React Native   | Long lists, work while drawing, life cycle, platform differences                     |

A method with nothing to judge in the scope is left out and named in the summary; an
analysis with such a method is refused.

Every method file names its evidence standard and the false positives to expect. One
quality specialist applies all quality methods to its files, one domain specialist the
domain methods. A specialist accounts for
each of its files under each method that applies to it; a file no method applies to is
counted in the summary and assigned to nobody. Left out with a reason, before any of that:
what your config excludes, lockfiles, vendored directories, minified output, files marked
as generated in their first lines, symbolic links and submodules. The config's `include`
overrides the plugin's own exclusions.

**Large scopes.** An assignment holds at most `partition.maxFiles` files and
`partition.maxBytes` bytes (80 and 300 000 by default); a larger scope is divided along
its directories. A stage starts `waveSize` agents at a time (4 by default) and lists the
next wave when the first has written its files.

**How much to audit at once.** One application or one group of packages, not a large
repository whole. One architect consolidates every accepted finding into one plan: a pilot
of 173 files gave 134 findings and a plan of 34 initiatives, which one architect and one
reader can hold; a repository of 4,000 files would give some twenty times that. The backlog
joins the audits. The inventory says so when an audit has more than 30 assignments; a
session's context and one plan do not stretch much further. To estimate a scope from its size: discovery cost the pilot about
0.013–0.018 USD per KB of assigned files with specialists on the largest model, review
about half of that again, and consolidation about 0.09 USD per finding. Fetch first: preflight reads the branches in flight from the
clone as it is.

**One method only.** `/refactor:analyze <method> [paths]` is an audit restricted to one
method that ends after discovery: preflight (no baseline: nothing will change),
reconnaissance, discovery, then the close, which writes `report.md` (findings with where
they are, and coverage), folds the findings into the backlog as "discovered" and commits
the folder. There is no review, plan or approval, and no source file changes. A finding
from an analysis is unreviewed; the next audit of those files reviews it.

**Shared evidence and requests.** Reconnaissance writes four files from fixed git commands,
limited to the inventory's files: how often each file changed, which files change together,
marker comments (TODO, FIXME, HACK, XXX) and lint or type suppressions. Each lists at least
200 lines (matches: 500) and more with the scope, so that every assignment's files are on
it; a specialist searches the file for its own paths. A specialist that
needs more asks in its findings file (`evidenceRequests`: `file-history`,
`symbol-history`, `co-change`); the CLI answers from a fixed set of git commands. No agent
runs a command.

The approval binds the audit, the plan version, the base commit, the branch, the selected
initiatives and their work packages. Change any of them, or commit anything outside the
approved packages, and the approval no longer holds; the audit presents the plan again.

**Declining a plan.** A plan you do not want at all is declined with `/refactor:drop plan
<reason>`, typed by you as the whole message while the plan waits. Nothing is approved; the
next `/refactor:audit` runs the closing checks, writes the report with your reason, puts
the findings into the backlog as validated and commits the audit's folder. A declined plan
cannot be approved afterwards: plan again with a new audit, which the backlog informs.

### Autonomous mode

Off unless you grant it, per audit, by typing

```text
/refactor:audit --autonomous --id 2027-01-15-core packages/core
```

as the whole message. The plugin's prompt hook records the grant outside the repository,
bound to that audit id, branch, base commit and scope. From then on the audit runs from
preflight to closed without you: where it would wait, a separate decision agent judges and
the CLI records, as **decided by delegation**, never as yours. It widens nothing else: the
path limits, the independent verifier and your checks stay, and it commits on the local
branch only.

**The plan.** The decision agent approves all or some work packages, settles each conflict, or
declines, with a reason each. The CLI refuses an approval of a package the agent does not
call achievable inside its paths, verifiable with your checks and worth its risk, leaves out
what depends on one left out, and binds the decision to the whole plan. A plan whose criteria
name files outside a package's paths goes back to the architect first.

**A failed work package.** After a failed verification the agent chooses:

- _retry_, when a change inside the paths can fix it. Three failures in all, of the checks or
  the verifier, are the maximum.
- _overrule_, only when the failure is about wording, scope or a small leftover. The CLI refuses
  it when a check fails or none ran, when the verifier could not judge or found a regression,
  and when the change touches files whose path names authentication, permissions, migrations,
  privacy or allergens.
- _drop_. The CLI drops a package by itself when it loses a test without a named surviving
  one, when its verifier has a doubt about such an area, and when its checks still fail at the
  maximum. What depends on it goes with it, and the audit goes on.

Checks that fail are run once more on the same change before they count; both runs are kept.
Checks marked `needsServices` are not run, and a criterion that needs one is a reason to leave
its package out.

**It always ends.** Everything is on disk: after a crash or a usage limit type `/refactor:audit`
in a new session and it goes on where it was. A step asked for five times without result ends
its work package, or stops the audit. A stop is in `state.json` under `autonomous.stopped`
(`code`, `reason`, `at`) and in the status as `stopped: <code>: <reason>`:

| Code                    | The audit cannot go on because                                   |
| ----------------------- | ---------------------------------------------------------------- |
| `audit-invalid`         | its state, branch, config or plugin version is not what it was   |
| `approval-void`         | the approval no longer holds                                     |
| `stray-changes`         | the working tree holds changes no work package made              |
| `agent-failed`          | a specialist, reviewer or architect did not deliver a valid file |
| `no-plan-decision`      | the decision agent did not deliver a valid decision on the plan  |
| `step-refused`          | a command kept being refused                                     |
| `closing-checks-failed` | a check that passed at the start fails at the close, twice       |
| `blocked`               | no next step is possible                                         |

A stop stays until you type the grant again. `/refactor:revoke <audit id>` ends the grant: a
plan approved by delegation then authorises nothing until you type `/refactor:approve` with
its digest. The grant ends when the audit closes.

**What you read afterwards.** `report.md` lists every delegated decision with its reason and
who made it (the agent or a fixed rule), and the follow-ups: what was left out or dropped, and
what an overruled package does not meet. The commits say it too.

### From a shell

The same CLI, when the plugin is enabled (`bin/` is on the Bash tool's `PATH`), or as
`node path/to/refactor-plugin/scripts/cli.mjs <command>`:

| Command                                  | What it does                                                                                                                                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`                                | The plugin version                                                                                                                                                                            |
| `status`                                 | The config, the open audit's stage, what blocks its gate and the next step                                                                                                                    |
| `validate <file> [--schema <name>]`      | Validates a document against one of the plugin's schemas                                                                                                                                      |
| `preflight [--with-services] [paths]`    | Starts an audit of the paths (default: everything)                                                                                                                                            |
| `preflight --method <name> [paths]`      | Starts an analysis: one method, discovery only                                                                                                                                                |
| `methods`                                | Lists the methods: name, kind, categories. Changes nothing                                                                                                                                    |
| `inventory`                              | Writes the inventory, the assignments, each assignment's file list and the reconnaissance evidence. After its stage: only puts back reconnaissance evidence that is missing                   |
| `evidence`                               | Serves the specialists' evidence requests (file or symbol history, co-change) from a fixed set of git commands                                                                                |
| `coverage`                               | Derives `coverage.json` from the inventory, the assignments, the findings files and the read log                                                                                              |
| `digest [--select <id,id>]`              | Presents the plan (the recommended initiatives, or the ones named), its conflicts and merges, and the digest to approve; writes `plan.md`; names branches in flight that touch a work package |
| `decide`                                 | Autonomous audits only: checks the decision agent's file against the grant and the rules, and records the decision                                                                            |
| `advance`                                | Moves to the next stage, or says what blocks it. The last one closes: backlog, then one commit                                                                                                |
| `package start`, `check`, `settle`       | The active work package: pick it; carry out its file request and check its change; settle its verification (a pass is committed, a fail sends it back)                                        |
| `package evidence <file>`                | Keeps the saved output of a run the orchestrator did itself (a database suite, say) as evidence for the verifier, for the change as it was checked. The CLI runs nothing                      |
| `package drop`                           | Sets aside the work packages you dropped: the active one's change is kept as a diff and undone                                                                                                |
| `report`                                 | Runs the closing checks and writes `report.md`                                                                                                                                                |
| `retrospective [--audit <id>]`           | Writes the generated part of a closed audit's `retrospective.md` and keeps the written one. Refused while an audit is open                                                                    |
| `practices`                              | The same for `practices.md`, over all closed audits                                                                                                                                           |
| `backlog`                                | Lists the backlog of the closed audits. Changes nothing                                                                                                                                       |
| `backlog resolve <id>... --commit <sha>` | Records that open items were fixed in a commit outside an audit: all of them, or none when one cannot be. Refused while an audit is open                                                      |

Exit codes: 0 done, 1 refused (one line per problem), 2 could not run as asked.
`--continue`, on a command that changes an audit, goes on when the command is done: it
carries out the next steps that need nobody, each with its own gate and at most one round of
checks, up to the next agent or decision, and prints the status. The status prints it on the
steps it names to the audit's own session.
`--session <id>`, anywhere on the line, names the Claude Code session a command comes from;
the audit skill passes it. A command that changes an audit is refused when the plugin's
hooks left no record of that session (see "Limits"). Without the option nothing is checked.

## Project config

One file per audited repository, at the fixed path `.claude/refactor.config.json`. It names
where audits keep their artifacts and what the plugin cannot know by itself: the convention
files to measure against (every specialist's brief names them), what to leave out, the repository's own check commands, and the model per
role. Start from [examples/refactor.config.example.json](examples/refactor.config.example.json);
the contract is [schemas/project-config.schema.json](schemas/project-config.schema.json).
Only `schemaVersion` and `artifactRoot` are required.

- `artifactRoot` is a directory of its own inside the repository: not the root, not inside
  `.git` or `.claude`, not a file, not a link or behind one, and holding nothing tracked
  but audits, the backlog and `practices.md`.
- `exclude` (path prefixes or globs, each with a reason) and `include` (paths the plugin's
  own exclusions would drop).
- `checks.impacted` and `checks.full`: commands, each optionally `needsServices` (run only
  with `--with-services`) and `onFailure: "block"` (no audit starts while it fails; the
  default records the failure in the baseline, and only a check that passed there can block
  later).
- `technologies`: corrections to what the manifests say, each a path with technologies to
  `add` (job definitions in a package that does not depend on the queue library) or to
  `remove` (a web framework makes a whole package an API's; its components are not). The
  names are the catalogue's (`refactor-audit methods`); later entries apply after earlier
  ones.
- `partition` and `waveSize`: how large an assignment may be and how many agents a stage
  starts at once.
- `parallelPackages` (1 to 4, default 1): how many approved work packages are implemented
  side by side, each in a git worktree of its own in the system's temporary directory. See
  [Implementing side by side](#implementing-side-by-side).
- A path in `exclude`, `include` or `technologies` that matches no tracked file is named
  when the inventory is written.
- The config cannot change during an audit; an audit records its hash.

## Implementing side by side

With `parallelPackages` above 1, implementers work ahead while the package before theirs is
checked, judged and committed. Only the writing is parallel:

- Each implementer has a worktree of its own, on no branch and with nothing installed. It can
  write only there, inside its own work package's paths, and its own file request. It cannot
  open or change the audit's working tree. Its edits need no permission prompt: the paths are
  the ones you approved, and nothing in that worktree is in yours yet.
- A finished package's files are copied into the audit's working tree, one package at a time.
  There the project's checks run, an independent verifier judges the diff, and the CLI
  commits, exactly as without `parallelPackages`.
- A package starts only when every package it depends on is committed, and never while an
  unfinished package before it, or one that is being worked on, touches the same files.
- A change that is not what the hooks saw the implementer write, or that lies outside its
  paths, is not taken over. An implementer that stops coming back is replaced once. After
  that, the package is implemented in the audit's own working tree.

The worktrees are removed as the packages land. After giving an audit up by removing its
folder, delete the `refactor-ahead-*` folder in the temporary directory and run
`git worktree prune`. Two or three is a good number: checks and verification stay serial, so
more implementers mostly wait.

## Permissions and data

What the plugin does, and what enforces it:

- **Agents have no shell and cannot start other agents.** Their tool lists are Read, Grep,
  Glob and Write (the implementer also Edit). Evidence only a shell can give is requested in
  the findings file and served by the CLI from its own fixed set of git commands.
- **A hook limits every agent's writes** (`PreToolUse` on Write, Edit, MultiEdit,
  NotebookEdit). A specialist, reviewer, architect, verifier or decision agent can write only its own
  artifact, and only during its stage. The implementer can write only inside the active,
  approved work package and its own file request, and never the audit's other files, `.claude`, git's files, the
  repository's git hooks or the plugin itself, whatever the work package's paths say. Paths
  are compared as real paths (a link is followed, also when its target does not exist yet).
  If the hook cannot decide, it denies.
- **Only a command you type approves a plan** (`UserPromptSubmit`). The hook records the
  approval when the whole message is `/refactor:approve <digest>` and the digest is the one
  of the plan as presented. The record lives outside the repository, in
  `~/.claude/refactor-plugin/approvals/`; the write hook refuses every Write or Edit there,
  for every session. The hook answers with a message to you that lists the work packages
  and paths the approval opened. The record is bound to the plan's whole SHA-256 and is
  retired when the audit closes.
- **Autonomous mode is the one exception, and you type it.** Without a grant recorded from
  your own prompt (`~/.claude/refactor-plugin/grants/`, refused to every Write and Edit) no
  agent decides anything. A decision agent has no shell and writes one file; the CLI checks
  the grant, the file, who wrote it and the rules above before it records anything.
- **In autonomous mode agents also read only the repository** and the plugin's reference
  files. Anything else is refused, since it would wait for a permission prompt.
- **Only a command you type drops a work package or overrules a verifier**
  (`/refactor:drop`, `/refactor:overrule`; the same hook, the same rule). The decision is
  recorded beside the approval, outside the repository, with your reason, and belongs to
  that approval: under another one it decides nothing. Neither adds a path or skips a check. Without a grant of autonomous mode, no agent and no skill of the plugin can make either.
- **The CLI deletes and moves files only on an implementer's request**, inside the active
  work package's approved paths, never the audit's files, `.claude`, git's files or
  anything reached through a link, and never onto an existing file.
- **A hook logs what each agent opened and wrote** (`PostToolUse`), into the audit folder. The
  gates use it to check that an artifact was written by the right role, that a reviewer did
  not see another assignment's work, and that each review has its own reviewer. A specialist
  or a reviewer cannot search the audit folder (`PreToolUse` on Grep and Glob), a Grep of one
  file of its shared `reconnaissance/` evidence apart: a search that starts in the artifact
  root, or whose pattern (a Glob's, or a Grep's `glob`) leads into it, is refused. The
  refusal reads the pattern, it does not run it: a pattern whose first folders are all
  wildcards (`**/discoveries/*`) is not recognised. For those the folder
  holds an `.ignore` file so that searches from the repository root skip it, and whatever a
  Grep does return from it is logged as opened, which the gates then refuse (a Glob lists
  names and no content, and is not logged). Every line of the log is checked against
  a schema: a line that is not a log entry stops the audit (only a last line cut off by a
  killed run is tolerated).
- **A hook lets agents read the plugin's own `methods/` and `schemas/`**, wherever the plugin
  is installed. Nothing else is pre-approved.
- **Your own session is left alone, with two exceptions.** The hooks restrict the plugin's
  agents. Outside an audit they do nothing to an ordinary session, which edits as before,
  except that no session writes `<artifactRoot>/backlog.json` or `backlog.md` with Write or
  Edit: the CLI folds each audit into the backlog at the close and records there what you
  fixed outside one (`backlog resolve`), and the next audit's
  architect is told what earlier audits made of the same code from it (ids, states and
  commits only, never text). While an audit is open, no session writes the audit's own files
  either: they are the record of who did what, written by the audit's agents and the CLI. What the audit cannot
  prevent it detects: a source change outside the active work package blocks the next gate.
- **Every changed file of a work package needs a logged edit by the implementer.** A change
  that reached the tree another way (a shell, a session without the hooks) is refused at
  the package's check. What your own checks rewrite in those files is part of the change.
- **The state is sealed.** `state.json` carries a hash of its content and is checked for
  contradictions on every command: an edit by hand, or by an agent, stops the audit with a
  message instead of moving it. The inventory and the assignments are compared with what
  the CLI derives again from git.
- **The CLI runs your check commands** (`checks` in the project config) at preflight, after
  each work package and at the close, in a shell, as you. It runs git, locally: it makes one
  commit per verified work package and one when the audit closes (the audit's folder and
  the backlog, nothing else), on the audit's branch, and restores a dropped work package's
  paths to the last commit. It never fetches, pushes or opens a pull request: what happens
  to the branch is yours to decide. Nothing else starts a process.
- **What is committed.** The audit's folder and the backlog, by the CLI. `preflight.json`
  records the plugin, Node.js, git and platform versions, the names of the programs your
  checks start and the names of the branches in flight (local ones too). No file content,
  no environment, no secrets. **The findings are part of it, also security problems nobody
  has repaired yet**, with where they are and what they allow: think of that before you push
  the audit's branch to a repository others can read. Everything an agent or the repository wrote is escaped when
  it is shown or put into a generated document.
- **Nothing is written through a link.** Every file the CLI writes replaces what is there;
  a link in the artifact root makes the config invalid.
- No MCP servers, no network access. The plugin never pushes, opens a pull request, deploys
  or touches production data.

### Limits

The approval gate holds against the plugin's agents. It does not hold against a process that
can start Claude Code itself:

- A session with an unrestricted shell can run `claude -p "/refactor:approve <digest>"`: that
  prompt reaches the hook like one you typed. The same goes for the grant of autonomous
  mode. Claude Code gives a hook no way to tell the two
  apart. No plugin agent has a shell; your own session's shell is governed by your permission
  rules.
- A shell command can write the record file, the audit's files or the backlog directly. The
  write hook covers the file tools, not Bash. A forged backlog can add an id, a state and a commit to
  the architect's brief, nothing more. While the project config is invalid, or names
  another artifact root than the file's, the hook protects by name instead: a
  `backlog.json` or `backlog.md` beside an `audits` folder, and the files of a folder
  under `audits/` whose `state.json` does not say closed.
- A path pattern in the project config is matched without a time limit. A pattern built to
  backtrack (twenty `a*` in a row) makes every command slow; whoever writes the config
  also writes the commands the checks run, so this guards nothing more than that.
- Whether Claude Code runs the prompt hook for a prompt that a scheduled task or another
  session sends was not tested. If it does, such a prompt counts as typed, like `claude -p`
  above. Declining a plan is typed the same way; it authorises nothing.
- A technology is recognised by the packages a manifest declares. Two manifests above a
  file add up, so one dependency at a workspace's root brings its method to every package.
  In a manifest other than `package.json` every word counts, so a mention in a description
  is enough. A technology used without a declared package (a driver loaded another way, a
  `requirements.txt`) is not seen, and every `.sql` file counts as PostgreSQL. The summary
  names the methods that had nothing to judge: read it, and correct what is wrong with
  `technologies` in the project config. An `exclude`, `include` or `technologies` path
  that matches no tracked file is named in the inventory's output.
- No agent has network access. Technology evaluation and dependency analysis know licences,
  advisories and releases from general knowledge only, and say so.
- Whether a finding is a bug or a refactoring is an agent's judgement, and a second one's in
  the review. The CLI enforces what follows from it, not the judgement.
- Findings are compared by the symbol they cite. Two findings on the same code that name
  no symbol, or different ones, are not put before the architect as a pair: it is asked to
  look for them, and nothing checks that it did.
- The CLI runs the project's check commands and git commits after an implementer has
  changed code. A check or a git hook therefore runs code the implementer wrote, as you:
  the verifier judges the diff before the commit, but the checks run before the verifier.
  That order is kept on purpose: the verifier judges the diff after the checks (what a
  formatter made of it, and the check results), and a verifier that read first would
  judge a diff that is not the one committed. The config that names the commands cannot
  change during an audit, and the implementer cannot write git hooks.
- Work packages are checked, judged and committed one at a time, in the audit's own working
  tree, also with `parallelPackages`: checks in several worktrees would need the repository's
  dependencies installed in each.
- One architect writes one plan from every accepted finding, and one session starts every
  agent of a stage. Both limit an audit to about 30 assignments (see "How much to audit at
  once"); consolidation in levels and a session per wave are not built.
- The audit's committed record names the branches in flight, local ones that were never
  pushed included (`preflight.json`, `plan.md`, the report).
- A dropped change is kept with `git diff --binary`; a path your `.gitattributes` marks
  `-diff` is kept without its content.
- A sparse checkout is refused (a tracked file that is not in the working tree), and on a
  file system that ignores case a file request cannot rename a file to the same name in
  another case: rename in two steps.
- Hooks can be turned off (`disableAllHooks`, or disabling the plugin). Without them nothing
  above is enforced. The plugin notices in two ways: its prompt hook leaves a marker per
  session (in `~/.claude/refactor-plugin/sessions/`) when you type one of its commands, and
  the audit skill's CLI calls are refused in a session without one; and an agent's artifact
  or an implementer's change without a line in the read log fails its gate. A CLI call from
  your own shell carries no session and is not checked.
- The seal on `state.json` is a hash, not a signature: it catches edits and accidents, not
  a process that computes the hash itself.
- Branches in flight are what your clone knows: local branches and the remote branches as
  last fetched. A branch whose changes reached the base branch by a squash merge is
  recognised only when the files it touched are now the same on both.
- An audit's folder holds no symbolic links: with one in it, every command refuses the
  audit until the link is removed.
- A file request deletes and moves files, not directories: an emptied directory
  disappears with its last tracked file, as in git.
- An overrule is your word against the verifier's. The plugin records it and shows it in
  the report; it does not check your reason.
- In autonomous mode the judgement is a model's. The rules in code catch failing checks, lost
  tests the diff shows by title and files with a telling path; they do not catch a verifier
  and a decision agent that are wrong together. Review the branch before you merge it.

Run audits in a session whose Bash permissions you would be comfortable with anyway, and
read the plan you approve.

## Develop

```bash
claude plugin validate --strict .
```

```bash
node --test "tests/**/*.test.mjs"
```

After changing a file in `schemas/`, regenerate the validators and commit them with the
schema (needs npm and network access; Ajv and its dependencies are pinned by the lockfile
in `scripts/dev/ajv/`; see [DEPENDENCIES.md](DEPENDENCIES.md)):

```bash
node scripts/dev/generate-validators.mjs
```

Layout: `skills/` (user-invoked skills), `agents/` (the seven roles), `methods/` (what a
specialist applies, read on demand, and `catalogue.json`: which method is whose and what it
applies to), `hooks/`, `scripts/cli.mjs` and `scripts/lib/` (the CLI
and the hooks' logic), `scripts/validators/` (generated, do not edit), `schemas/` (the
contracts), `examples/`, `tests/` (`node:test`), `evals/`:

- `evals/<case>/`: `claude plugin eval` cases. Most build their workspace with
  `evals/lib/scaffold.mjs`: the fixture repository `evals/fixtures/mini-monorepo/` at a given
  point of a canned audit. The node tests use the same canned audit.
- `evals/fixtures/mini-monorepo.seeds.json`: the defects seeded in the fixture, per method:
  positives a method must report, negatives it must not (each looks like a defect and is
  not, for a reason the fixture documents), and a clean scope. Every method has an
  `analyze-<method>-finds-seeds` case, and every quality method an
  `analyze-<method>-clean-scope` one.
  Under `consolidation` it names what the later stages must make of the findings: a
  duplicate that two assignments report (merged), two findings with conflicting
  recommendations (a conflict, not a choice) and a false positive for the reviewer (rejected
  with a reason); the canned audit holds all three.
  `node evals/lib/score.mjs <audit folder>…` scores any audit of the fixture against the
  seeds: recall, seeded false positives, other findings, and what became of the duplicate,
  the conflict and the false positive. A new method needs seeds and its
  cases (`tests/plugin-structure.test.mjs` checks).
- `evals/scripted/run-audit.mjs`: a whole audit as a sequence of headless sessions, one stage
  each, with the cost of every session recorded. For what one user turn cannot show. With
  `--autonomous <id>` it types the grant once and nothing else.

Running the evals and what they cost: [DEPENDENCIES.md](DEPENDENCIES.md), "Running the evals".

## Troubleshooting

- **`/refactor:status` is unknown.** The plugin is not loaded in this session: start Claude
  Code with `--plugin-dir`, or install it and run `/reload-plugins`.
- **`refactor-audit: command not found`.** `bin/` is on the `PATH` only inside Claude Code's
  Bash tool while the plugin is enabled. From your own shell, call `scripts/cli.mjs` with
  `node`.
- **The audit says "blocked" and nothing moves.** `/refactor:status` lists what blocks the
  stage's gate. A source change made outside the audit is the usual cause before approval:
  commit or revert it on another branch; the audit's base commit must stay in the history.
- **"its seal does not match its content".** Something other than the CLI changed
  `state.json`. Restore the file from git (`git checkout -- <file>` when it was committed
  with a work package) or start a new audit; the CLI will not guess which parts to trust.
- **"check failed … prettier --check ." and the output names only the audit's own files.**
  An audit started on 0.1.0, which did not write Prettier settings for its files. Do not
  upgrade or change `.prettierignore` while it is open. Put this in
  `<artifactRoot>/audits/<audit-id>/.prettierrc` and let the audit continue:
  `{ "requirePragma": true, "overrides": [{ "files": "*.json", "options": { "parser": "json-stringify" } }] }`
- **"the plugin's hooks left no record of session …".** The session runs without the
  plugin's hooks (`disableAllHooks`, a disabled plugin, a plugin loaded after the session
  started). Enable it, run `/reload-plugins`, and type `/refactor:audit` again.
- **"changed without a recorded edit by the implementer".** A file of the work package was
  changed by something else: a shell command or a session without the hooks. Revert that
  change (`git checkout -- <file>`) and let the audit continue.
- **"the checks changed files the work package had not changed".** One of your check
  commands writes files (a formatter with `--write` over the whole repository). It may
  reformat what the work package changed, nothing else: revert the other files and point
  the check at a command that only reports.
- **"the read log is damaged".** A line of `read-log/` is not a log entry any more. Restore
  the file from git if it was committed with a work package; otherwise the audit cannot
  show who opened and wrote what, and has to be given up (remove its folder).
- **A work package fails again and again.** The status says which commands end it:
  `/refactor:drop <WP> <reason>` or, after a verifier's fail, `/refactor:overrule <WP>
<reason>`. Type one yourself; the audit never does.
- **"inventory.json is not what the plugin derives from the repository".** The inventory or
  the assignments were edited, or the tracked files changed before approval. Before
  discovery has started, `refactor-audit inventory` writes them again.
- **`note: … holds uncommitted files` after the close.** Something changed the audit's
  folder after its last commit. Commit or discard it yourself; the audit is over.
- **"nothing was approved"** after `/refactor:approve`. The message says why: the digest is
  not the presented plan's, the branch or the source changed, or the audit is not waiting for
  an approval. Run `/refactor:audit` to have the plan presented again.
- **"does not apply to any of the … files in scope".** The method has nothing to judge there,
  often because no manifest declares its technology. Name other paths or another method.
- **"has no "## Judgement" line any more"** (or `## Proposals`). The heading that separates
  what is generated from what you wrote is gone. Put it back above your text.
- **An agent's write is refused with `REFACTOR-WRITE-SCOPE` or `REFACTOR-APPROVAL-GATE`.** That
  is the hook doing its job; the message names what the agent may write.
- **Your own Write or Edit is refused with `REFACTOR-PROTECTED`.** The file is an approval
  record, the backlog, or belongs to an open audit. An audit's files become yours again
  when it closes; the backlog is the CLI's at all times.
- **"initiatives … are alternatives of conflict …"** or **"depends on … which is not
  selected"** from `digest`. The selection does not hold together: name one option of the
  conflict, or add the initiative the dependency belongs to. Nothing is put forward until
  `digest` succeeds.
- **"findings … cite the same code … and consolidation says nothing about them".** The
  architect's plan passed over two findings on one symbol; `/refactor:audit` sends it back.
- **"reconnaissance evidence is missing".** A file under the audit's `reconnaissance/` was
  deleted. `/refactor:audit` puts it back (`inventory`); it is derived from the base commit.
- **A search is refused with `REFACTOR-INDEPENDENCE`.** A specialist or a reviewer tried to
  search the audit folder, by where the search starts or by its pattern; it opens the
  files its brief names instead. Only a Grep of one `reconnaissance/` file, named by its
  path, is allowed.
- **A work package fails your checks for a reason outside its paths** (a dependency that is
  not installed, a service that is down). Put the cause right and run `/refactor:audit`
  again: a change the checks failed is checked again as it is. A change a verifier failed has
  to be revised, or overruled or dropped by you (`/refactor:overrule`, `/refactor:drop`).
- **Giving an audit up.** At the approval gate: `/refactor:drop plan <reason>`, then
  `/refactor:audit` closes it. During implementation: drop the work packages that are
  left. Before there is a plan (the wrong scope, too large, a damaged record) nothing is
  worth keeping: delete the audit's folder (`<artifactRoot>/audits/<audit-id>/`, untracked
  until the close), switch back to your branch and delete `refactor/<audit-id>`.
- **"the audit ran on plugin … this is …: resume on the same version".** The plugin was
  upgraded while an audit was open. Finish or give the audit up on the version it started
  on (`claude --plugin-dir` with a checkout of that version loads it for one session), or
  give it up and start a new one.
- **"the plugin's method catalogue or inventory rules changed since the inventory was
  taken".** The plugin's files changed under the same version (a development checkout).
  During reconnaissance `/refactor:audit` writes the inventory again; later, put the files
  back or give the audit up.
- **`practices.md` says "Left out, their state cannot be read"** and names a closed audit.
  Usually a symbolic link was added to that audit's folder after it closed. Remove the
  link and commit; the audit is read again the next time `/refactor:improve-practices`
  runs.
- **`note: the project config names paths that match no tracked file`.** An `exclude`,
  `include` or `technologies` path in the config has a typing error or names something
  that is gone. The config cannot change during an audit: give the audit up, correct the
  config, commit and start again.
- **`refactor-audit <command>: failed: [git] ...`.** git could not run. On macOS in a
  sandboxed shell `/usr/bin/git` cannot start; the CLI then uses the git of the selected
  developer directory. `REFACTOR_DEBUG=1` prints where a failure came from.
- **"cannot tell the schema"** from `validate`: the file is not named `refactor.config.json`;
  pass `--schema project-config`.
