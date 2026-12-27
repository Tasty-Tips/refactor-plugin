# Changelog

Versions follow semantic versioning. The version is in `.claude-plugin/plugin.json`.

## 0.5.0 (2026-12-27)

A smaller findings log in git, and findings fixed outside an audit.

- `backlog.json` has one line per item, so a changed item is one changed line. Its content is
  the same. A file in the old format is still read, and the next write converts it: expect one
  large diff then. If you keep a `.prettierrc` of your own in the artifact root, give it
  `requirePragma`, or your `prettier --check` may refuse the file.
- New command `backlog resolve <id>... --commit <sha>` records that open items were fixed in a
  commit outside an audit. It is refused for an unknown id, an item that is not open, a commit
  git does not know, and while an audit is open. It writes the backlog and leaves the commit to
  you.
- Such an item has the new status `resolved` and keeps it through later audits. An audit that
  finds it again opens it again, and its architect is told that it had been fixed.
- `backlog` with an argument it does not know is refused; it used to print the list.

**Older versions of the plugin cannot read a backlog that holds a `resolved` item** or one that
was resolved once: they refuse the file. Upgrade the plugin everywhere the repository is audited
before the first `backlog resolve`. The one-line format alone is readable by every version.

Upgrading: finish or give up any open audit first.

## 0.4.1 (2026-12-24)

- A work package may name files with square brackets, as file-based routers use them
  (`app/post/[id].tsx`). A plan or a file request with such a path was refused. Brackets are
  plain characters everywhere: in git commands, the guards and parallel worktrees.
- A file request no longer takes an ignored file such as `[id].tsx` for a tracked one because
  its neighbour `i.tsx` is tracked.

Upgrading: finish or give up any open audit first.

## 0.4.0 (2026-12-24)

Work packages implemented side by side, off by default.

- `parallelPackages` in the project config (1 to 4): implementers work ahead, each in a git
  worktree of its own. Checks, verification and commits stay one at a time, in the audit's
  own working tree. A package starts only when its dependencies are committed and no
  unfinished package before it touches its files.
- The hooks bind an implementer to its worktree and its work package's paths. A change they
  did not see it make is not taken over.
- New commands `package ahead` and `package wait`, a sixth hook (`SubagentStop`), and the
  optional fields `ahead`, `notAhead` and `landing` in `state.json`.

Upgrading: finish or give up any open audit first.

## 0.3.0 (2026-12-24)

Faster work packages. Nothing about who decides, verifies or commits has changed.

- `--continue` on a command that changes an audit carries out the following steps that need
  nobody and prints the status. A work package takes the orchestrator two commands and two
  agents, instead of some fourteen calls. Each step still has its own gate.
- An agent's brief is a file in the audit's `work/` folder (ignored by git); the orchestrator
  passes on its path instead of copying it.
- A failed check names its errors: the lines that hold them are kept also when they are far
  from the end of the output, and the whole output is kept in `work/`.
- Every plan, not only an autonomous one, is sent back to the architect when a criterion
  names a file outside its work package's paths. The architect names files rather than
  directories.
- After an approval the skills suggest `/clear` before the implementation.

Upgrading: finish or give up any open audit first.

## 0.2.0 (2026-12-24)

Autonomous mode, off by default: `/refactor:audit --autonomous --id <id> [paths]` lets one
audit run from preflight to closed without you.

- The grant is recorded by the prompt hook outside the repository and bound to the audit id,
  branch, base commit and scope. `/refactor:revoke <id>` ends it, and so does the close.
- A new agent, `refactoring-decider`, approves, narrows or declines the plan and decides on
  failed work packages. The new command `decide` checks the grant and the agent's file and
  records the decision as delegated. This amends the rule that only the operator can: it
  still holds for every audit without a grant.
- Rules the code enforces: failing checks are never overruled; a change that loses a test
  without a named surviving one, or leaves a doubt about a sensitive area, is dropped; three
  failures end a work package; a step that gets nowhere ends the package or stops the audit
  with a code in `state.json`.
- `report.md` has the sections "Delegated decisions" and "Follow-ups"; commits, status and
  summary say what was decided by delegation.
- New optional fields: `readOnlyPaths` in the plan; `regressions`, `lostTests` and `doubts` in a
  verification (required in autonomous mode); `models.decider` in the project config. In every
  audit the architect is told to keep criteria inside a package's paths.

Also: a Glob from the repository root that listed another agent's file no longer counts as
having opened it. In a small repository it had every review refused.

An audit without a grant otherwise works as in 0.1.2. Upgrading: finish or give up any open audit first.

## 0.1.2 (2026-12-24)

Two kinds of acceptance criteria could never be met, so their work packages were always sent
back:

- A criterion about the commit message. The implementer's request can now carry the text of
  the message (`commitBody`). It is part of the change the verifier judges and of its hash,
  and is committed below the fixed subject.
- A criterion that needs a run the project's `impacted` checks do not include, such as a
  suite against a database. `package evidence <file>` keeps the saved output of a run the
  orchestrator did itself, marked as such and tied to the checked change.

A work package that uses neither is hashed and committed as before.

## 0.1.1 (2026-12-24)

- A project whose checks run Prettier over the whole repository (`prettier --check .`) no
  longer fails every work package on the audit's own files. Preflight writes a
  `.prettierrc` in the artifact root that leaves the audits' Markdown alone and judges their
  JSON as it is written; it is committed with the audit, so the project's CI passes too. A
  `.prettierrc` the project already has there is left as it is.

Upgrading: finish or give up any open audit first, since an audit goes on only under the
version it started on. To get past the failed check in an open 0.1.0 audit, see
"check failed" under Troubleshooting in the README.

## 0.1.0 (2026-12-22)

The first release: every stage of an audit, twenty discovery methods, an approval only the
operator can give, and one pilot on a real repository up to the approval gate.
Implementation and verification have run on the fixture only.

Upgrading: there is no earlier release. From a development checkout of 0.1.0, finish or
give up any open audit first; its inventory was taken by other rules.

With the release:

- MIT licence, an icon, install and upgrade instructions tested from a fresh clone and on
  a second repository, and a "First audit" walk-through in the README.
- `/refactor:drop plan <reason>`, typed by the operator at the approval gate, declines the
  whole plan: nothing is approved, and the audit closes with its findings in the backlog.
  A declined plan cannot be approved afterwards.
- `/refactor:audit --workflow` and the wave workflow are gone, and with them `Workflow`
  among the audit skill's allowed tools: the test showed no saving.
- The inventory records a hash of the method catalogue and the inventory rules. An audit
  whose inventory or assignments no longer follow from plugin files that changed under the
  same version says that, instead of calling its own documents wrong.
- The inventory names `exclude`, `include` and `technologies` paths of the project config
  that match no tracked file, and says when an audit has more than 30 assignments.
- Reconnaissance evidence lists more lines with the scope, so every assignment's files are
  on it.
- A specialist's or a reviewer's search is refused when it starts in the artifact root or
  its pattern leads there, also through a brace, a class or a Grep's `glob`
  (`<artifact root>/audits/*/discoveries/*` used to pass). What a search returns from an
  audit folder is logged however the result names the file.
- While the project config is invalid, or names another artifact root, a session's tools
  still cannot write the backlog or the files of an open audit's folder.
- A plan declined while an approval that no longer holds is still on record closes with
  nothing approved.
- A run of `**/` in a config path is one and no longer backtracks per repeat.
- The implementer's brief names a failed verification under the name the file has, also
  after a run that died while settling it.
- The plan as presented says how many work packages an approval sets in motion.
- The validator generator installs Ajv from a committed lockfile.
- **Changed formats** (optional additions): `audit-state.schema.json` takes `declined`,
  `inventory.schema.json` takes `rulesHash`.

After the first pilot on a real repository (Phase G):

- The project config takes `technologies`: per path, technologies to add to or remove from
  what the manifests declare, so a method of one technology reaches code whose package
  does not depend on the library (job definitions) and leaves code it does not concern.
- A specialist or a reviewer may Grep one file of the audit's shared reconnaissance
  evidence, named by its path; the rest of the audit folder stays closed to their searches.
- The scripted runner records the branch and the source changes after every session.

- Plugin manifest; listed in the host repository's marketplace.
- `/refactor:status`: the plugin version and the state of the project config.
- `refactor-audit` (`bin/`, over `scripts/cli.mjs`): `version`, `validate <file>`, `status`.
- Project config schema, version 1, with an example.
- Validators generated from the schemas with Ajv and committed; nothing to install to run them.
- Eval cases for the Claude Code behaviours the design depends on.
- The minimal slice of the audit: nine stages from preflight to close, each with a gate the
  CLI computes from files, git and the read log (`preflight`, `inventory`, `evidence`,
  `coverage`, `digest`, `advance`, `package start|check|commit`, `report`).
- `/refactor:audit` (run or resume) and `/refactor:approve <digest>` (user-typed only).
- Six agents without a shell: quality and domain specialist, findings reviewer, architect,
  implementer, verifier. Three methods: dead code, duplication, monorepo.
- Hooks: write scope per role, approval gate, read log, a search guard that keeps
  specialists and reviewers out of the audit folder, and read access to the plugin's own
  methods and schemas. An open audit's files are written only by its agents and the CLI.
- Schemas for the audit state, coverage, findings, review, plan, approval and verification.
- Fixture repository with a canned audit, eval cases for the gates, and a scripted headless
  run of a whole audit.
- On macOS the CLI falls back to the developer directory's git when `/usr/bin/git` cannot
  start (a sandboxed shell).
- Bookkeeping. Preflight records the base commit, the plugin (version and a fingerprint of
  its files), the tools the checks need, the baseline and the branches with work in flight
  (`preflight.json`); a check with `onFailure: "block"` lets no audit start while it fails.
- Inventory with categories, the plugin's own exclusions (lockfiles, vendored, minified,
  generated, links, submodules), the config's `exclude` and `include`.
- A method catalogue (`methods/catalogue.json`): which method applies to which category.
  Assignments per method kind, divided along directories when large (`partition`), each
  with a file list; agents are started in waves (`waveSize`).
- Coverage is derived (`coverage.json`): one cell per file, method and assignment. A file
  list replaces the scope as what a specialist accounts for.
- The state is sealed and checked for contradictions; two commands at once cannot overwrite
  each other. The inventory and the assignments are compared with what the CLI derives.
- A change in a work package needs a logged edit by the implementer.
- The close folds the findings into `<artifactRoot>/backlog.json` (one item per finding
  across audits) and commits the audit's folder. `backlog` lists it.
- Generated documents: `summary.md` at every stage, `plan.md` with the digest, `report.md`.
- A marker per session, left by the prompt hook; the CLI refuses to change an audit from a
  session that names itself (`--session`) and has none.
- Schemas for the inventory, the assignments, the preflight record, the backlog, the method
  catalogue and the session marker; the coverage schema describes the derived document.
- The project config may start with a byte order mark; `artifactRoot` must be a directory
  of its own inside the repository, not a link, holding nothing but audits and the backlog.
- Files are written through a temporary file and a rename: a link is replaced, never
  followed. Text from agents and the repository is escaped in everything generated.

- Core discovery. Five more methods (architecture, complexity, consistency, type safety,
  test quality) beside dead code, duplication and the workspace analysis; every method file
  has the same parts, an evidence standard and its expected false positives.
- `/refactor:analyze <method> [paths]`: one method's discovery, a report, the backlog, a
  commit; no review, plan or change. `refactor-audit preflight --method`, `methods`.
- Reconnaissance evidence for every specialist, written by the CLI from fixed git commands
  (`reconnaissance/`: change frequency, co-change, markers, suppressions); the stage's gate
  requires it. A third evidence request, `co-change`.
- `report.md` says where each finding is.

- Review and plan. A reviewer's rejection carries a reason (`rejectionReason`), a merge its
  target; the report lists every rejection with its reason and rationale.
- Consolidation across assignments: the plan has a required `consolidation` block
  (`merges`, `conflicts`, `distinct`). The CLI names the accepted findings that cite the
  same symbol of the same file and refuses a plan that says nothing about a pair. A merged
  finding is planned through the one it was merged into and is one backlog item with it.
- Conflicting recommendations are a conflict with options: never recommended, never planned
  outside the options, at most one option in a selection. The digest binds what
  consolidation recorded.
- The plan document and the `digest` output show a recommended and an optional group, the
  conflicts, the merges and what each initiative needs. A refused `digest` withdraws the
  selection shown before it.
- The architect is told what earlier audits made of the same code (backlog ids and states).
  No session writes the backlog with Write or Edit.
- `inventory` after its stage puts back reconnaissance evidence that was deleted.
- The fixture's canned audit and seeds hold a duplicate across two assignments, a conflict
  and a false positive for the reviewer; `evals/lib/score.mjs` reports what became of them.
- **Changed formats** (no released version reads the old ones): `review.schema.json`
  requires `rejectionReason` on a rejection and allows it nowhere else;
  `plan.schema.json` requires `consolidation`.
- The fixture has seeded positives and negatives per method and a clean scope
  (`evals/fixtures/mini-monorepo.seeds.json`), two eval cases per method, and a scorer
  (`evals/lib/score.mjs`).
- Experimental: `/refactor:audit --workflow` started a wave through a plugin workflow
  (removed with the release).
- A specialist's brief names the convention files of the project config (`conventions`), or
  says that the repository names none.
- An open audit whose folder holds a symbolic link is refused. An analysis cannot close
  after source changed, and never changes a backlog item's reviewed status.

- Implement and verify. An implementer's file request (`requests/<WP>.files.json`,
  `file-request.schema.json`) has the CLI delete or move files inside the work package's
  approved paths at the package's check; each is recorded as the implementer's change.
- `package commit` is now `package settle`: a pass is committed, a fail sends the work
  package back and is the command done, not refused.
- `/refactor:drop <WP> <reason>` and `/refactor:overrule <WP> <reason>` (user-typed only,
  recorded by the prompt hook beside the approval): give an approved work package up, or
  commit the change a verifier failed. `package drop` keeps a dropped change as a diff and
  undoes it. Both are in the report; a dropped finding stays validated in the backlog.
- A file request names tracked files or files its implementer wrote: no symbolic link, no
  file git ignores, no place below a file or a link. A work package starts from a clean
  tree; a drop undoes only what the implementer changed. A commit the repository's hooks
  refuse leaves nothing staged and can be tried again.
- The diff of record is taken after the checks: a check may reformat what the work package
  changed and nothing else.
- Every line of the read log is validated (`read-log-entry.schema.json`); a damaged line
  stops the audit.
- The digest also binds what the plan leaves out as it was shown: the deferred findings and
  the id, title and group of every initiative not selected. A refused `digest` removes
  `plan.md` with the selection, also when the plan cannot be read.
- An audit whose approved work packages are all verified or dropped goes from
  implementation straight to the close.
- The plugin never fetches, pushes or opens a pull request (tested against a remote).
- The fixture's canned audit approves a second work package that deletes a file.
- **Changed formats** (no released version reads the old ones): `audit-state.schema.json`
  has the work-package status `dropped` and the fields `fileRequests`, `dropped` and
  `overruled`; an approval's digest differs for the same plan.

Changed since the minimal slice, for anyone with an audit folder from it: `coverage.json`
no longer holds the assignments (`assignments.json` does), `state.json` needs a seal, and
`preflight.json` is required. An audit started before this change cannot be continued.

- The full catalogue: twelve more methods. Performance, dependency, documentation, security,
  observability and technology evaluation for the quality specialist; API, background jobs,
  build tooling, PostgreSQL, React and React Native for the domain specialist. A method of
  one technology applies where a manifest or a language names the technology. A method with
  nothing to judge is named in the summary; an analysis with one is refused at preflight.
- Reported only. Bugs, security and performance problems carry a severity, have a section
  of their own in the summary and the report, and are refused in an initiative and in a work
  package. Security and performance analysis report nothing else. A reviewer can make a
  finding report-only.
- Every work package names the findings it answers; every initiative says what would have
  prevented its cause. The digest and the plan document show both.
- `/refactor:retrospective` and `/refactor:improve-practices`, with the CLI commands
  `retrospective` and `practices`: a generated part, and a written part that is kept.
- The fixture has two more packages (a server, a mobile app), a pipeline and seeds for all
  twenty methods.
- **Changed formats** (no released version reads the old ones): `findings.schema.json`
  requires `severity` on a report-only finding and allows it nowhere else;
  `plan.schema.json` requires `findingIds` on a work package and `prevention` on an
  initiative; `review.schema.json` allows `reportOnlySeverity` on an accepted finding;
  `method-catalogue.schema.json` requires `technologies`; an inventory file may carry
  `technologies`.
