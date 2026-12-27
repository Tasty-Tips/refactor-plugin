/**
 * The plugin's one command-line entry point (`bin/refactor-audit` is a shim over it).
 * Deterministic bookkeeping lives here so that skills and agents call it instead of
 * re-deriving facts in conversation. Subcommands so far:
 *
 *   version                              the plugin version
 *   validate <file> [--schema <name>]    check a JSON document against one of the schemas
 *   status                               version, project config, the open audit: what blocks
 *                                        its stage and what to do next
 *   preflight [--autonomous] [--id <id>] [--method <name>] [scope...]
 *                                        start an audit: clean tree, base commit, runtime, tools,
 *                                        baseline checks, branches in flight. With --method, an
 *                                        analysis: that one method, discovery only
 *   inventory                            write the inventory, the assignments, their file lists
 *                                        and the reconnaissance evidence
 *   evidence                             serve the specialists' open evidence requests
 *   coverage                             derive file-level coverage; fails on an unaccounted file
 *   digest [--select <ids>]              put a selection of the plan forward and print its digest
 *   advance                              move to the next stage, if the current one's gate holds;
 *                                        the last one closes the audit and commits its folder
 *   decide                               autonomous audits: check the decision agent's file and
 *                                        record what it decides, marked as delegated
 *   package evidence <file>              keep the output of a run done outside the CLI (a .txt or
 *                                        .log file outside the repository) for the verifier
 *   package ahead                        with `parallelPackages`: worktrees for the work packages
 *                                        that can be implemented side by side now
 *   package wait                         until one of them is implemented (9 minutes at most)
 *   package start|check|settle|drop      one approved work package: pick it; carry out its file
 *                                        request and check it; settle it by its verification
 *                                        (commit on a pass, back to implementation otherwise);
 *                                        set aside what was given up
 *   report                               run the closing checks and generate the report
 *   backlog                              what the audits of this repository have found so far
 *   backlog resolve <id>... --commit <sha>
 *                                        record that open items were fixed in a commit outside
 *                                        an audit; refused while one is open
 *   methods                              the methods of the plugin: what `preflight --method` takes
 *   retrospective [--audit <id>]         write the measured part of a closed audit's retrospective
 *                                        (the last one's), keeping the judgement written below it
 *   practices                            write the measured part of practices.md, over all closed
 *                                        audits, keeping the proposals written below it
 *
 * `--session <id>` (any command) names the Claude Code session that calls: a command that
 * changes an audit is refused when the plugin's hooks left no marker for that session.
 *
 * `--continue` (any command that changes an audit): when the command is done, carry out the
 * next steps that need nobody (advance, pick or check a work package, settle, set aside,
 * serve evidence) up to the next agent or decision, and print the status.
 *
 * Exit codes: 0 fine, 1 refused (an invalid document, a blocked gate; the reasons are printed),
 * 2 the command could not run as asked.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { approvalProblems, readPlan, some } from "./lib/approval.mjs";
import { supervise } from "./lib/autonomy.mjs";
import {
    OPEN_STATUSES,
    backlogPath,
    readBacklog,
    resolveItems,
    writeBacklog,
} from "./lib/backlog.mjs";
import { plain } from "./lib/markdown.mjs";
import { runChecks } from "./lib/checks.mjs";
import { decideByDelegation } from "./lib/delegate.mjs";
import { serveEvidence, writeReconnaissance } from "./lib/evidence.mjs";
import {
    changedPaths,
    commitCount,
    createBranch,
    currentBranch,
    gitVersion,
    headCommit,
    resolveRef,
    trackedFiles,
} from "./lib/git.mjs";
import { AUTONOMOUS_FLAG, grantOf, requireGrant, scopeOf, waitingGrant } from "./lib/grants.mjs";
import {
    buildInventory,
    catalogueOf,
    fileList,
    fileListPath,
    loadCatalogue,
    planAssignments,
    rulesHash,
    sizeNote,
    unmatchedPatterns,
    unusedMethods,
} from "./lib/inventory.mjs";
import { beginAhead, waitForLane } from "./lib/ahead.mjs";
import { advanceAudit, writeCoverage, writeSummary } from "./lib/outputs.mjs";
import {
    checkPackage,
    dropPackages,
    recordRun,
    settlePackage,
    startPackage,
} from "./lib/packages.mjs";
import { underPath } from "./lib/paths.mjs";
import { planDigest, selectionOf } from "./lib/plan.mjs";
import { PROJECT_CONFIG_PATH, pluginVersion } from "./lib/plugin-info.mjs";
import {
    baseBranch,
    collisions,
    inFlight,
    pluginFingerprint,
    requireNode,
    toolsOf,
} from "./lib/preflight.mjs";
import {
    FORMAT_SETTINGS,
    PRACTICES,
    isAuditId,
    Problems,
    artifactRoot,
    closedAudits,
    configProblems,
    loadContext,
    parseJson,
    readArtifact,
    repositoryRoot,
    saveState,
    throughLink,
    writeArtifact,
    writeFormatSettings,
    writeText,
} from "./lib/project.mjs";
import { buildMarkdown, planMarkdown } from "./lib/report.mjs";
import { writePractices, writeRetrospective } from "./lib/retrospective.mjs";
import { hooksSeen, isSessionId } from "./lib/session.mjs";
import { inspect, reconnaissanceDamage } from "./lib/stages.mjs";
import { schemaNames, validateDocument } from "./lib/validate.mjs";
import { briefPrompt } from "./lib/work.mjs";

export { repositoryRoot };

const EXIT_OK = 0;
const EXIT_INVALID = 1;
const EXIT_USAGE = 2;

const USAGE = `Usage: refactor-audit <command>

  version                              Print the plugin version
  validate <file> [--schema <name>]    Validate a JSON document against a schema
  status                               Print the version, the project config and the open audit
  preflight [--autonomous] [--id <id>] [--method <name>] [scope...]
                                       Start an audit of the repository, or of some paths; with
                                       --method an analysis: one method, discovery only; with
                                       --autonomous only if the operator granted it
  inventory                            Write the inventory, the assignments, their file lists and
                                       the reconnaissance evidence
  evidence                             Serve the specialists' open evidence requests
  coverage                             Derive file-level coverage
  digest [--select <id,id>]            Put a selection of the plan forward and print its digest
  advance                              Move the audit to its next stage; the last one closes it
  decide                               Record what an autonomous audit's decision agent decided
  package evidence <file>              Keep the output of a run done outside the CLI
  package ahead                        With parallelPackages in the config: begin the work
                                       packages that can be implemented side by side now
  package wait                         Until one of them is implemented (9 minutes at most)
  package start|check|settle|drop      Work through one approved work package: settle commits it
                                       on a verifier's pass and sends it back otherwise; drop
                                       sets aside what was given up
  report                               Run the closing checks and generate the report
  backlog                              Print what the audits of this repository have found
  backlog resolve <id>... --commit <sha>
                                       Record that open backlog items were fixed in a commit
                                       outside an audit; refused while an audit is open
  methods                              Print the plugin's methods (what --method takes)
  retrospective [--audit <id>]         Write what a closed audit (the last one) measured, for a
                                       retrospective; what was written below it is kept
  practices                            Write what all closed audits measured, for proposals on
                                       engineering practices; what was written below it is kept

  --with-services (preflight, package check, report): also run the checks that need services
  --session <id> (any command): the Claude Code session that calls; a command that changes an
                 audit is refused when the plugin's hooks left no marker for that session
  --continue (a command that changes an audit): go on to the next agent or decision, and
                 print the status
`;

/** The commands that change an audit: refused from a session the plugin's hooks did not run in. */
const CHANGING = new Set([
    "preflight",
    "inventory",
    "evidence",
    "coverage",
    "digest",
    "decide",
    "advance",
    "package",
    "report",
]);
/**
 * The steps `--continue` carries out by itself. Not among them: `preflight` and `digest`, which
 * are the operator's moments, and `report`, whose checks take as long as all others together.
 */
const UNATTENDED = new Set([
    "package ahead",
    "package wait",
    "inventory",
    "evidence",
    "advance",
    "decide",
    "package start",
    "package check",
    "package settle",
    "package drop",
]);
/** More steps in a row than any audit needs between two agents. */
const MAX_UNATTENDED = 20;
/** How many blockers the status prints before it only counts them. */
const MAX_BLOCKERS = 12;

/** File names whose schema is known without `--schema`. */
const SCHEMA_BY_FILE_NAME = [
    { pattern: /^refactor\.config(\.example)?\.json$/, schema: "project-config" },
];

/**
 * @typedef {object} Output
 * @property {(line: string) => void} out
 * @property {(line: string) => void} err
 */

/** @type {Output} */
const CONSOLE = {
    out: (line) => process.stdout.write(`${line}\n`),
    err: (line) => process.stderr.write(`${line}\n`),
};

/**
 * Reads and validates one JSON file. A file that cannot be read is `unreadable`, which is
 * not the same as invalid: the caller could not be told anything about its content.
 *
 * @param {string} file
 * @param {string} schemaName
 * @returns {Promise<{ valid: boolean, errors: string[], unreadable?: string }>}
 */
async function validateFile(file, schemaName) {
    let text;
    try {
        text = readFileSync(file, "utf8");
    } catch (error) {
        return { valid: false, errors: [], unreadable: error.message };
    }
    let document;
    try {
        document = parseJson(text);
    } catch {
        // Without the parser's message: it quotes the file, which may be none of the caller's business
        return { valid: false, errors: ["not valid JSON"] };
    }
    return validateDocument(schemaName, document);
}

/**
 * @param {string[]} args
 * @param {string} cwd
 * @param {Output} io
 * @returns {Promise<number>}
 */
async function runValidate(args, cwd, io) {
    const schemaFlag = args.indexOf("--schema");
    const schemaArg = schemaFlag === -1 ? undefined : args[schemaFlag + 1];
    const files = args.filter(
        (_, index) => schemaFlag === -1 || (index !== schemaFlag && index !== schemaFlag + 1)
    );
    if (files.length !== 1 || (schemaFlag !== -1 && !schemaArg)) {
        io.err(USAGE);
        return EXIT_USAGE;
    }
    const [file] = files;
    const schemaName =
        schemaArg ??
        SCHEMA_BY_FILE_NAME.find(({ pattern }) => pattern.test(basename(file)))?.schema;
    if (!schemaName || !schemaNames().includes(schemaName)) {
        io.err(
            `refactor-audit validate: ${schemaName ? `unknown schema "${schemaName}"` : `cannot tell the schema of ${file}`}; name one with --schema (known: ${schemaNames().join(", ")})`
        );
        return EXIT_USAGE;
    }
    if (!existsSync(resolve(cwd, file))) {
        io.err(`refactor-audit validate: no such file: ${file}`);
        return EXIT_USAGE;
    }
    const { valid, errors, unreadable } = await validateFile(resolve(cwd, file), schemaName);
    if (unreadable) {
        io.err(`refactor-audit validate: cannot read ${file}: ${unreadable}`);
        return EXIT_USAGE;
    }
    if (valid) {
        io.out(`valid: ${file} (${schemaName})`);
        return EXIT_OK;
    }
    io.err(`invalid: ${file} (${schemaName})`);
    for (const error of errors) io.err(`  ${error}`);
    return EXIT_INVALID;
}

/**
 * The CLI as it was called, so that the commands it prints match the permission a skill
 * holds (`node "${CLAUDE_PLUGIN_ROOT}/scripts/cli.mjs" ...`) even when the plugin root is
 * reached through a link; this file's own path when it was not started as a script.
 */
function self() {
    const own = fileURLToPath(import.meta.url);
    const called = process.argv[1];
    try {
        if (called && realpathSync(called) === realpathSync(own)) return `node "${called}"`;
    } catch {
        // Not started from a file
    }
    return `node "${own}"`;
}

/**
 * Prints what to do next: commands to run and agents to start, each agent with the model,
 * the effort and the brief to pass on unchanged.
 *
 * @param {import("./lib/stages.mjs").Step[]} steps
 * @param {Output} io
 * @param {{ session?: string }} [options] The session to name in the commands, so the
 *   orchestrator passes it on without having to remember it.
 * @param {import("./lib/project.mjs").AuditContext} [context] The open audit. For a session
 *   that runs it, a brief goes into a file, and the last command goes on by itself.
 */
function printSteps(steps, io, { session } = {}, context) {
    if (steps.length === 0) return;
    const running = Boolean(context) && isSessionId(session);
    const suffix = isSessionId(session) ? ` --session ${session}` : "";
    const last = steps.filter((step) => !step.note).at(-1);
    const goesOn = (step) =>
        running && step === last && (UNATTENDED.has(step.run) || step.run === "report");
    io.out("next:");
    for (const step of steps) {
        if (step.run)
            io.out(`  run: ${self()} ${step.run}${suffix}${goesOn(step) ? " --continue" : ""}`);
        else if (step.note) io.out(`  note: ${step.note}`);
        else {
            io.out(
                `  agent: ${step.agent} | model: ${step.model} | effort: ${step.effort}${step.ahead ? " | background" : ""}`
            );
            io.out("  brief: <<<");
            const prompt = running ? briefPrompt(context, step) : step.prompt;
            for (const line of prompt.split("\n")) io.out(`  ${line}`);
            io.out("  >>>");
        }
    }
}

/** @returns {string[]} The ids of the audits in the artifact root, all of them closed. */
function auditIds(root, config) {
    const dir = join(root, artifactRoot(config), "audits");
    if (!existsSync(dir)) return [];
    return readdirSync(dir).filter((id) => existsSync(join(dir, id, "state.json")));
}

/**
 * @param {string} cwd
 * @param {Output} io
 * @param {{ home?: string }} options
 * @returns {Promise<number>}
 */
async function runStatus(cwd, io, options) {
    io.out(`refactor plugin ${pluginVersion()}`);
    const root = repositoryRoot(cwd);
    const configFile = join(root, PROJECT_CONFIG_PATH);
    if (!existsSync(configFile)) {
        io.out(`project config: none (${PROJECT_CONFIG_PATH} does not exist)`);
        return EXIT_OK;
    }
    const { valid, errors, unreadable } = await validateFile(configFile, "project-config");
    if (unreadable) {
        io.out(`project config: ${PROJECT_CONFIG_PATH}, unreadable (${unreadable})`);
        return EXIT_OK;
    }
    // What the schema cannot say: where the audits' folder may be
    const placement = valid
        ? configProblems(root, parseJson(readFileSync(configFile, "utf8")))
        : [];
    const problemsOfConfig = [...errors, ...placement];
    io.out(
        `project config: ${PROJECT_CONFIG_PATH}, ${problemsOfConfig.length === 0 ? "valid" : "invalid"}`
    );
    for (const error of problemsOfConfig) io.out(`  ${error}`);
    if (problemsOfConfig.length > 0) return EXIT_OK;

    const seen = hooksSeen(root, options.session, options);
    if (seen === "seen") io.out("hooks: on in this session");
    if (seen === "not-seen") {
        io.out(
            "hooks: no record of this session yet (the plugin's prompt hook writes one when a /refactor: command is typed; without it, commands that change an audit are refused)"
        );
    }

    let context;
    try {
        context = await loadContext(root);
    } catch (error) {
        if (!(error instanceof Problems)) throw error;
        io.out("audit: unreadable");
        for (const problem of error.problems) io.out(`  ${plain(problem)}`);
        return EXIT_OK;
    }
    if (!context.audit) {
        const closed = auditIds(root, context.config);
        const waiting = await waitingGrant(context, options);
        if (closed.length > 0) {
            const named = closed.filter(isAuditId);
            const other = closed.length - named.length;
            io.out(
                `audit: none open (closed: ${[...named, ...(other > 0 ? [`${other} whose folder name is no audit id`] : [])].join(", ")})`
            );
            const loose = changedPaths(root).filter((path) =>
                underPath(path, artifactRoot(context.config))
            );
            printSteps(
                [
                    ...(loose.length > 0
                        ? [
                              {
                                  note: `${artifactRoot(context.config)}/ holds ${loose.length} uncommitted files (a close was interrupted, a retrospective or the practices were written, or something changed them since): commit them yourself`,
                              },
                          ]
                        : []),
                    ...(waiting
                        ? []
                        : [
                              {
                                  note: "the last audit is closed; a new one starts with the preflight command, on a clean working tree",
                              },
                          ]),
                ],
                io,
                options
            );
        } else {
            io.out("audit: none");
            if (!waiting) printSteps([{ run: "preflight" }], io, options);
        }
        if (waiting) {
            io.out(`autonomous: granted at ${waiting.grantedAt} for audit ${waiting.auditId}`);
            printSteps(
                [
                    {
                        run: `preflight ${AUTONOMOUS_FLAG} --id ${waiting.auditId}${waiting.scope.map((path) => ` ${path}`).join("")}`,
                    },
                ],
                io,
                options
            );
        }
        return EXIT_OK;
    }
    const { audit, state } = context;
    io.out(`audit: ${audit.id}, stage ${state.stage}, in ${audit.rel}/`);
    if (state.analysis) {
        io.out(
            `analysis: ${state.analysis.method} on ${state.scope.join(", ") || "the whole repository"} (discovery only: nothing is reviewed, planned or changed)`
        );
    }
    try {
        const started = await readArtifact(join(audit.dir, "preflight.json"), "preflight");
        if (
            started.plugin.version === pluginVersion() &&
            started.plugin.fingerprint !== pluginFingerprint()
        ) {
            io.out(
                `plugin: its files changed since the audit started (still version ${pluginVersion()}); the audit goes on with the files as they are now`
            );
        }
    } catch (error) {
        // A missing or invalid preflight record is one of the blockers below
        if (!(error instanceof Problems)) throw error;
    }
    const approval = await approvalProblems(context, options);
    if (state.declined)
        io.out(
            `plan: declined as a whole ${state.declined.delegated ? "by delegation" : "by the operator"} (${plain(state.declined.reason)}); the audit closes without it`
        );
    io.out(
        approval.record
            ? `approval: recorded ${approval.record.delegated ? `by delegation${approval.record.delegated.confirmedAt ? " (confirmed by the operator)" : ""} ` : ""}for digest ${approval.record.digest} (initiatives ${approval.record.selectedInitiatives.join(", ")}; work packages ${approval.record.workPackages.join(", ")})${approval.problems.length > 0 ? ", but it no longer holds" : ""}`
            : "approval: none"
    );
    const inspected = await inspect(context, options);
    const { problems, grant } = inspected;
    let { steps } = inspected;
    let stopped;
    if (grant.record)
        io.out(
            grant.holds
                ? `autonomous: granted at ${grant.record.grantedAt}; decisions are made by delegation`
                : `autonomous: off (${plain(grant.problem)}); the decisions are the operator's`
        );
    else if (grant.problem) io.out(`autonomous: off (${plain(grant.problem)})`);
    // Only the session that runs the audit moves the counters: a look from outside does not
    if (grant.holds && seen === "seen")
        ({ steps, stopped } = await supervise(context, inspected, options));
    else if (grant.holds && state.autonomous?.grantedAt === grant.record.grantedAt)
        stopped = state.autonomous.stopped;
    if (problems.length > 0) {
        io.out(`blocked (${problems.length}):`);
        for (const problem of problems.slice(0, MAX_BLOCKERS)) io.out(`  ${plain(problem)}`);
        if (problems.length > MAX_BLOCKERS)
            io.out(`  and ${problems.length - MAX_BLOCKERS} more of the same kind`);
    } else io.out("gate: holds");
    if (stopped) {
        io.out(`stopped: ${stopped.code}: ${plain(stopped.reason)}`);
        steps = [
            {
                note: `the audit cannot go on without the operator. Once the cause is dealt with, typing /refactor:audit ${AUTONOMOUS_FLAG} --id ${audit.id} lets it go on; without a new grant the stop stays`,
            },
        ];
    }
    printSteps(steps, io, options, seen === "seen" ? context : undefined);
    // Named once: the next status does not start the same agent again
    const named =
        seen === "seen" ? steps.flatMap(({ agent, ahead }) => (agent && ahead) || []) : [];
    if (named.length > 0) {
        const issuedAt = (options.now ?? new Date()).toISOString();
        for (const lane of state.ahead) if (named.includes(lane.id)) lane.issuedAt = issuedAt;
        await saveState(context);
    }
    return EXIT_OK;
}

/**
 * Carries out the steps that need nobody, up to the next agent, decision or refusal, and
 * prints the status. Every step is the command of its own name, with its own gate: this only
 * saves the caller from asking for them one by one. At most one check and one
 * wait for an agent, since a caller waits for them.
 *
 * @param {string} cwd
 * @param {Output} io
 * @param {{ home?: string, session?: string }} options
 * @param {{ checked: boolean }} already Whether the command before this ran the checks.
 * @returns {Promise<number>} The exit code: refused when a step was.
 */
async function goOn(cwd, io, options, { checked }) {
    let code = EXIT_OK;
    let waited = false;
    const began = Date.now();
    for (let n = 0; n < MAX_UNATTENDED && code === EXIT_OK; n += 1) {
        const context = await requireContext(cwd);
        if (!context.audit) break;
        const inspected = await inspect(context, options);
        let { steps } = inspected;
        if (inspected.grant.holds && hooksSeen(context.root, options.session, options) === "seen") {
            const supervised = await supervise(context, inspected, options);
            if (supervised.stopped) break;
            ({ steps } = supervised);
        }
        const step = steps.find(({ note }) => !note);
        if (!step?.run || !UNATTENDED.has(step.run)) break;
        if (step.run === "package check") {
            // The caller's shell ends a command after ten minutes: no checks after a long wait
            if (checked || Date.now() - began > 4 * 60_000) break;
            checked = true;
        }
        if (step.run === "package wait") {
            if (waited || checked) break;
            waited = true;
        }
        const [name, ...args] = step.run.split(" ");
        try {
            await COMMANDS[name](args, cwd, io, options);
        } catch (error) {
            if (!(error instanceof Problems)) throw error;
            code = refused(step.run, error, io);
        }
    }
    io.out("");
    await runStatus(cwd, io, options);
    return code;
}

/** Prints why a command was refused. */
function refused(command, error, io) {
    io.err(`refactor-audit ${command}: refused`);
    for (const problem of error.problems) io.err(`  ${plain(problem)}`);
    return EXIT_INVALID;
}

/**
 * @param {string} cwd
 * @returns {Promise<import("./lib/project.mjs").AuditContext>} The repository's context.
 * @throws {Problems} When it has no project config.
 */
async function requireContext(cwd) {
    const context = await loadContext(repositoryRoot(cwd));
    if (!context) {
        throw new Problems([
            `no project config: ${PROJECT_CONFIG_PATH} does not exist (examples/refactor.config.example.json is a starting point)`,
        ]);
    }
    return context;
}

/**
 * @param {any} catalogue The methods of the audit (one, for an analysis).
 * @param {{ root: string, config: any, scope: string[], method?: string, auditRel: string }} audit
 * @returns {{ inventory: { files: any[], excluded: any[] }, assignments: any[] }}
 * @throws {Problems} When none of the methods applies to a file of the scope.
 */
function requireWork(catalogue, { root, config, scope, method, auditRel }) {
    const inventory = buildInventory(root, config, scope, catalogue.technologies);
    const assignments = planAssignments(inventory, catalogue, config, auditRel);
    if (assignments.length === 0) {
        throw new Problems([
            `${method ? `${method} does not apply` : "no method of the plugin applies"} to any of the ${inventory.files.length} files in scope: there is nothing to audit`,
        ]);
    }
    return { inventory, assignments };
}

/**
 * What the commands that look back start from.
 *
 * @throws {Problems} While an audit is open (its folder and the backlog are still moving), or
 *   when none has closed.
 */
async function requireClosed(cwd) {
    const context = await requireContext(cwd);
    if (context.audit) {
        throw new Problems([
            `audit ${context.audit.id} is open at stage ${context.state.stage}: look back when it is closed`,
        ]);
    }
    const { root, config, configHash } = context;
    const closed = await closedAudits(root, { config, configHash });
    if (closed.contexts.length === 0) {
        throw new Problems([
            `no audit has closed in this repository yet${closed.unreadable.length > 0 ? ` (unreadable: ${closed.unreadable.join(", ")})` : ""}`,
        ]);
    }
    return { context, closed };
}

/** @throws {Problems} When no audit is open, or it is not at `stage`. */
async function requireAudit(cwd, stage) {
    const context = await requireContext(cwd);
    if (!context.audit)
        throw new Problems(["no audit is open: start one with the preflight command"]);
    if (stage && context.state.stage !== stage) {
        throw new Problems([
            `the audit is at stage ${context.state.stage}; this command belongs to ${stage}`,
        ]);
    }
    return context;
}

/** Splits arguments into flags (with the value of those that take one) and the rest. */
function parseArgs(args, valued = []) {
    const flags = {};
    const rest = [];
    for (let index = 0; index < args.length; index += 1) {
        const arg = args[index];
        if (!arg.startsWith("--")) rest.push(arg);
        else if (valued.includes(arg)) flags[arg] = args[(index += 1)];
        else flags[arg] = true;
    }
    return { flags, rest };
}

/**
 * `backlog resolve`: the operator's record that open items were fixed outside an audit.
 *
 * @returns {Promise<number | undefined>}
 * @throws {Problems} While an audit is open (its close writes the backlog), or when an item
 *   or the commit is not one that can be recorded; then nothing is written.
 */
async function resolveInBacklog(args, cwd, io) {
    const { flags, rest: ids } = parseArgs(args, ["--commit"]);
    const { "--commit": ref, ...unknown } = flags;
    if (ids.length === 0 || !ref || Object.keys(unknown).length > 0) return EXIT_USAGE;
    const context = await requireContext(cwd);
    if (context.audit) {
        throw new Problems([
            `audit ${context.audit.id} is open at stage ${context.state.stage}: resolve backlog items when it is closed`,
        ]);
    }
    const { root, config } = context;
    const commit = resolveRef(root, ref);
    if (!commit) throw new Problems([`git knows no commit "${ref}"`]);
    const rel = await writeBacklog(context, resolveItems(await readBacklog(context), ids, commit));
    writeFormatSettings(root, config);
    io.out(`resolved in ${commit.slice(0, 10)}: ${[...new Set(ids)].join(", ")}`);
    io.out(`written, not committed: ${rel}, ${rel.replace(/\.json$/, ".md")}`);
}

const COMMANDS = {
    async preflight(args, cwd, io, options) {
        const { flags, rest } = parseArgs(args, ["--id", "--method"]);
        const method = flags["--method"];
        if (Object.hasOwn(flags, "--method")) {
            const known = (await loadCatalogue()).methods.map(({ name }) => name);
            if (!known.includes(method)) {
                throw new Problems([
                    `${typeof method === "string" ? `"${plain(method)}" is no method of the plugin` : "--method names no method"} (known: ${known.join(", ")})`,
                ]);
            }
        }
        const scope = scopeOf(rest);
        const autonomous = flags[AUTONOMOUS_FLAG];
        if (autonomous && (method || typeof flags["--id"] !== "string"))
            throw new Problems([
                `${AUTONOMOUS_FLAG} needs --id and is for an audit, not for an analysis`,
            ]);
        requireNode();
        const context = await requireContext(cwd);
        const { root, config, configHash } = context;
        if (context.audit) {
            const open = `${context.state.analysis ? `analysis (${context.state.analysis.method})` : "audit"} ${context.audit.id} is already open at stage ${context.state.stage}`;
            // An analysis asked for while something else is open must not pass for started
            if (method && context.state.analysis?.method !== method) {
                throw new Problems([
                    `${open}: finish it first, or remove its folder ${context.audit.rel}/ to give it up`,
                ]);
            }
            // The same analysis asked for on other paths would report on the wrong ones
            const asked = [...scope].sort().join("\n");
            if (
                method &&
                scope.length > 0 &&
                asked !== [...context.state.scope].sort().join("\n")
            ) {
                throw new Problems([
                    `${open} on ${context.state.scope.join(", ") || "the whole repository"}, not on ${scope.join(", ")}: finish it first, or remove its folder ${context.audit.rel}/ to give it up`,
                ]);
            }
            io.out(`${open}: continue it`);
            return;
        }
        const branch = currentBranch(root);
        if (!branch)
            throw new Problems(["HEAD is detached: check out the branch the audit should run on"]);
        const dirty = changedPaths(root);
        if (dirty.length > 0)
            throw new Problems([
                `the working tree is not clean (${dirty.length} paths, such as ${dirty[0]})`,
            ]);
        const tracked = trackedFiles(root);
        const unknown = scope.filter((prefix) => !tracked.some((path) => underPath(path, prefix)));
        if (unknown.length > 0)
            throw new Problems(unknown.map((prefix) => `scope ${prefix} holds no tracked file`));
        // Everything under the artifact root is the audits': left out of the inventory and
        // of every "did the source change" question. Source there would go unseen
        const rootRel = artifactRoot(config);
        const backlogRel = backlogPath(config);
        const foreign = tracked.filter(
            (path) =>
                underPath(path, rootRel) &&
                !underPath(path, `${rootRel}/audits`) &&
                path !== backlogRel &&
                path !== backlogRel.replace(/\.json$/, ".md") &&
                path !== `${rootRel}/${PRACTICES}` &&
                path !== `${rootRel}/${FORMAT_SETTINGS}`
        );
        if (foreign.length > 0) {
            throw new Problems([
                `artifactRoot ${rootRel} holds tracked files that are not the audits' (${some(foreign)}): name a directory of its own in the project config`,
            ]);
        }
        // Asked before anything is created: an audit nobody has work in could go nowhere
        requireWork(await catalogueOf({ analysis: method ? { method } : undefined }), {
            root,
            config,
            scope,
            method,
            auditRel: rootRel,
        });
        const base = baseBranch(root, config);
        const backlog = await readBacklog(context);

        const baseCommit = headCommit(root);
        const startedAt = (options.now ?? new Date()).toISOString();
        const auditsDir = join(root, artifactRoot(config), "audits");
        let id = flags["--id"];
        for (let n = 1; !id; n += 1) {
            const candidate = `${startedAt.slice(0, 10)}-${baseCommit.slice(0, 7)}-${n}`;
            if (!existsSync(join(auditsDir, candidate))) id = candidate;
        }
        const { valid } = await validateDocument("audit-state", { ...EMPTY_STATE, auditId: id });
        if (
            !valid ||
            existsSync(join(auditsDir, id)) ||
            throughLink(root, `${artifactRoot(config)}/audits/${id}`)
        )
            throw new Problems([`"${id}" cannot be the audit's id`]);

        const tools = toolsOf(root, config);
        // An analysis changes no source, so it has nothing to compare the checks with
        const baseline = method
            ? []
            : runChecks(root, config, ["impacted", "full"], {
                  withServices: flags["--with-services"],
              }).results;
        // A check the project marks as one that must pass: an audit does not start on a
        // repository where it fails, since every later result would be measured against that
        const blocking = baseline.filter(
            ({ kind, command, exitCode }) =>
                exitCode !== null &&
                exitCode !== 0 &&
                (config.checks?.[kind] ?? []).some(
                    (check) => check.command === command && check.onFailure === "block"
                )
        );
        if (blocking.length > 0) {
            throw new Problems(
                blocking.map(
                    ({ command, exitCode }) =>
                        `check failed (exit ${exitCode}) and the project config lets no audit start while it fails (onFailure: block): ${command}`
                )
            );
        }
        const left = changedPaths(root);
        if (left.length > 0) {
            throw new Problems([
                `the checks left changes in the working tree (${some(left)}): have them write only what git ignores, or clean up after themselves`,
            ]);
        }

        const onBase = branch === base.name;
        const auditBranch = onBase ? `refactor/${id}` : branch;
        const flying = inFlight(root, base, [branch, auditBranch]);
        const audit = { id, dir: join(auditsDir, id), rel: `${artifactRoot(config)}/audits/${id}` };
        const state = {
            ...EMPTY_STATE,
            auditId: id,
            pluginVersion: pluginVersion(),
            configHash,
            repository: { baseCommit, branch: auditBranch },
            scope,
            baseline,
            ...(method ? { analysis: { method } } : {}),
        };
        const started = { ...context, audit, state };
        const record = {
            schemaVersion: 1,
            auditId: id,
            startedAt,
            plugin: { version: pluginVersion(), fingerprint: pluginFingerprint() },
            runtime: {
                node: process.versions.node,
                git: gitVersion(root),
                platform: `${process.platform} ${process.arch}`,
            },
            repository: {
                baseCommit,
                branch: auditBranch,
                startedOn: branch,
                baseBranch: base.name,
                baseBranchCommit: base.commit,
                aheadOfBase: commitCount(root, base.commit, baseCommit),
                behindBase: commitCount(root, baseCommit, base.commit),
            },
            tools,
            inFlight: {
                // Without the changed paths themselves: they are looked up again when a
                // plan is put forward, and would make the record as large as the repository
                branches: flying.branches.map((flown) => ({
                    name: flown.name,
                    commit: flown.commit,
                    ahead: flown.ahead,
                    files: flown.files,
                    areas: flown.areas,
                    worktree: flown.worktree,
                    landed: flown.landed,
                    lastCommit: flown.lastCommit,
                })),
                omitted: flying.omitted,
            },
            backlog: {
                items: backlog.items.length,
                open: backlog.items.filter(({ status }) => OPEN_STATUSES.includes(status)).length,
            },
        };
        // Nothing is created before both records are known to be writable: a refusal
        // here leaves no branch and no folder behind
        for (const [schema, document] of [
            ["preflight", record],
            ["audit-state", state],
        ]) {
            const checked = await validateDocument(schema, document);
            if (!checked.valid) {
                throw new Problems(
                    checked.errors.map(
                        (error) => `the audit cannot be recorded (${schema}): ${error}`
                    )
                );
            }
        }
        if (autonomous)
            await requireGrant(
                root,
                { auditId: id, branch: auditBranch, baseCommit, scope },
                options
            );
        if (onBase) createBranch(root, auditBranch);
        await saveState(started);
        await writeArtifact(join(audit.dir, "preflight.json"), "preflight", record);
        // Searches from the repository root skip the audit folder: an agent finds the code,
        // not what another agent wrote about it. The files are opened by name.
        writeText(join(audit.dir, ".ignore"), "*\n");
        writeFormatSettings(root, config);
        await writeSummary(started, options);
        const failing = baseline.filter(({ exitCode }) => exitCode !== null && exitCode !== 0);
        const open = flying.branches.filter(({ landed }) => !landed);
        io.out(
            `${method ? `analysis (${method})` : "audit"} ${id} started on branch ${auditBranch} at ${baseCommit}`
        );
        io.out(
            `baseline: ${baseline.length} checks, ${failing.length} failing${failing.map((c) => `\n  fails already: ${c.command}`).join("")}`
        );
        for (const tool of tools.filter(({ available }) => !available))
            io.out(`tool not found: ${tool.name} (started by: ${tool.usedBy.join("; ")})`);
        io.out(
            `in flight: ${open.length} branches with work that is not on ${base.name}${flying.omitted > 0 ? ` (${flying.omitted} more not looked at)` : ""}; backlog: ${backlog.items.length} items from earlier audits`
        );
        io.out(`summary: ${audit.rel}/summary.md`);
    },

    async inventory(args, cwd, io) {
        const context = await requireAudit(cwd);
        const { root, config, audit, state } = context;
        if (state.stage === "preflight") {
            throw new Problems([
                "the audit is at stage preflight; this command belongs to reconnaissance",
            ]);
        }
        if (state.stage !== "reconnaissance") {
            // After its stage the inventory is fixed. What can still be put back is the
            // reconnaissance evidence, which is derived from it and the base commit
            const inventory = await readArtifact(
                join(audit.dir, "inventory.json"),
                "inventory",
                `${audit.rel}/inventory.json`
            );
            const damage = await reconnaissanceDamage(context);
            if (damage.length > 0) {
                throw new Problems([
                    "evidence is restored only from reconnaissance documents that hold",
                    ...damage,
                ]);
            }
            const restored = writeReconnaissance(context, inventory, { onlyMissing: true });
            io.out(
                `reconnaissance evidence restored: ${restored.join(", ") || "nothing was missing"} (the inventory and the assignments are fixed after reconnaissance)`
            );
            return;
        }
        const header = {
            schemaVersion: 1,
            auditId: audit.id,
            baseCommit: state.repository.baseCommit,
        };
        const catalogue = await catalogueOf(state);
        const { inventory: listed, assignments } = requireWork(catalogue, {
            root,
            config,
            scope: state.scope,
            method: state.analysis?.method,
            auditRel: audit.rel,
        });
        const inventory = { ...header, rulesHash: rulesHash(), ...listed };
        await writeArtifact(join(audit.dir, "inventory.json"), "inventory", inventory);
        await writeArtifact(join(audit.dir, "assignments.json"), "assignments", {
            ...header,
            assignments,
        });
        // The lists are the assignments' own: nothing of an earlier run is left beside them
        rmSync(join(audit.dir, "assignments"), { recursive: true, force: true });
        mkdirSync(join(audit.dir, "assignments"), { recursive: true });
        for (const assignment of assignments) {
            writeText(
                join(root, fileListPath(audit.rel, assignment.id)),
                fileList(inventory, assignment, catalogue)
            );
        }
        const evidence = writeReconnaissance(context, inventory);
        io.out(
            `inventory: ${inventory.files.length} files, ${inventory.excluded.length} excluded, ${assignments.length} assignments (${some(assignments.map((a) => a.id))})`
        );
        const unused = unusedMethods(catalogue, assignments);
        if (unused.length > 0)
            io.out(`methods with nothing to judge in this scope: ${unused.join(", ")}`);
        io.out(`reconnaissance evidence: ${evidence.join(", ")}`);
        // For the operator: what the config says and nothing answers to, and an audit too
        // large to end in a plan anybody reads
        const unmatched = unmatchedPatterns(root, config);
        if (unmatched.length > 0)
            io.out(
                `note: the project config names paths that match no tracked file (a typing error leaves files in, or a method unassigned): ${some(unmatched.map((entry) => JSON.stringify(plain(entry).slice(0, 120))))}`
            );
        // An analysis ends in a report, not in a plan
        const large = state.analysis ? null : sizeNote(assignments.length);
        if (large) io.out(`note: ${large}`);
    },

    async evidence(args, cwd, io) {
        const context = await requireAudit(cwd, "discovery");
        const { assignments } = await readArtifact(
            join(context.audit.dir, "assignments.json"),
            "assignments",
            "assignments.json"
        );
        const { served, problems } = await serveEvidence(context, assignments);
        for (const file of served) io.out(`served: ${file}`);
        if (served.length === 0) io.out("served: nothing (no open request)");
        // Answered in the evidence file itself, so the specialist reads why and goes on
        for (const problem of problems) io.out(`refused: ${plain(problem)}`);
    },

    async coverage(args, cwd, io) {
        const context = await requireAudit(cwd);
        const { result, inventory } = await writeCoverage(context);
        io.out(
            `coverage: ${inventory.files.length} files, ${result.cells} file-and-method cells (${context.audit.rel}/coverage.json)`
        );
        for (const [status, n] of Object.entries(result.counts).sort()) io.out(`  ${status}: ${n}`);
        for (const { category, files } of result.noMethodApplies)
            io.out(`  no method applies: ${files} ${category} files`);
        if (result.pending.length > 0)
            io.out(`  without a valid findings file: ${some(result.pending)}`);
        if (result.unaccounted.length > 0)
            throw new Problems(result.unaccounted.map((entry) => `unaccounted: ${entry}`));
    },

    async digest(args, cwd, io, options) {
        const { flags } = parseArgs(args, ["--select"]);
        const context = await requireAudit(cwd, "approval");
        const { root, config, audit, state } = context;
        if (state.declined) {
            throw new Problems([
                "the operator declined this plan as a whole: nothing is put forward, the audit closes",
            ]);
        }
        // Everything but the missing approval must hold before a digest is shown. A
        // refusal leaves nothing put forward: the selection shown before it is withdrawn,
        // and with it the document that showed it
        const shownBefore = Boolean(state.selection);
        delete state.selection;
        const withdraw = async (problems) => {
            if (shownBefore) await saveState(context);
            rmSync(join(audit.dir, "plan.md"), { force: true });
            return new Problems(problems);
        };
        let plan;
        try {
            plan = await readPlan(context);
        } catch (error) {
            if (!(error instanceof Problems)) throw error;
            throw await withdraw(error.problems);
        }
        if (!plan || plan.initiatives.length === 0) {
            throw await withdraw(["the plan holds no initiative: there is nothing to approve"]);
        }
        const recorded = (await approvalProblems(context, options)).problems;
        const blocking = (await inspect(context, options)).problems.filter(
            (problem) => !recorded.includes(problem)
        );
        if (blocking.length > 0) throw await withdraw(blocking);

        const initiativeIds =
            typeof flags["--select"] === "string"
                ? flags["--select"].split(",").filter(Boolean)
                : plan.initiatives.filter((i) => i.recommended).map((i) => i.id);
        if (initiativeIds.length === 0)
            throw await withdraw([
                "the plan recommends no initiative: name the selection with --select <id,id>",
            ]);
        const { initiatives, workPackages, problems } = selectionOf(plan, initiativeIds);
        if (problems.length > 0) throw await withdraw(problems);
        const branch = currentBranch(root);
        const digest = planDigest({
            auditId: audit.id,
            plan,
            initiativeIds,
            baseCommit: state.repository.baseCommit,
            branch,
        });
        state.selection = { initiatives: initiativeIds, digest };
        await saveState(context);
        // Other work as it stands now, not as it stood when the audit started
        let flying = null;
        try {
            flying = inFlight(root, baseBranch(root, config), [branch]).branches;
        } catch (error) {
            if (!(error instanceof Problems)) throw error;
        }
        writeText(
            join(audit.dir, "plan.md"),
            planMarkdown(audit, state, plan, { initiatives, workPackages }, digest, flying ?? [])
        );

        io.out(
            `Plan version ${plan.planVersion} of audit ${audit.id}, branch ${branch}, base commit ${state.repository.baseCommit}`
        );
        io.out("");
        // What an agent wrote is shown as one line each: a line break in a title must
        // not read as a line of the CLI's own
        const say = (line) => io.out(plain(line));
        const { merges, conflicts, distinct } = plan.consolidation;
        say("Selected for approval:");
        for (const initiative of initiatives) {
            say(
                `  ${initiative.id}: ${initiative.title} (${initiative.recommended ? "recommended" : "optional"})`
            );
            say(`    objective: ${initiative.objective}`);
            say(`    design: ${initiative.chosenDesign}`);
            say(
                `    findings: ${initiative.findingIds.join(", ")}; risks: ${initiative.risks.join("; ") || "none named"}`
            );
            for (const { kind, proposal } of initiative.prevention)
                say(`    prevention proposed, not part of the work (${kind}): ${proposal}`);
        }
        // What an approval sets in motion, to weigh before typing it
        say(
            `Work packages, in order (${workPackages.length}; each is implemented and verified by an agent session of its own and runs the repository's checks at least once, one after the other. Select fewer with --select <id,id>):`
        );
        for (const wp of workPackages) {
            say(`  ${wp.id} (${wp.initiativeId}): ${wp.title}`);
            say(`    may change: ${wp.paths.join(", ")}`);
            say(`    answers: ${wp.findingIds.join(", ")}`);
            say(`    depends on: ${wp.dependsOn.join(", ") || "nothing"}`);
            for (const criterion of wp.acceptanceCriteria) say(`    must hold: ${criterion}`);
            for (const { name, paths } of collisions(flying ?? [], wp.paths))
                say(`    in flight: branch ${name} changes ${some(paths)}`);
        }
        if (flying === null)
            say("Branches in flight: not looked at (the base branch does not exist here)");
        const others = plan.initiatives.filter((i) => !initiativeIds.includes(i.id));
        const list = (group) => group.map((i) => `${i.id} (${i.title})`).join("; ");
        const recommended = others.filter((i) => i.recommended);
        const optional = others.filter((i) => !i.recommended);
        if (recommended.length > 0) say(`Not selected, recommended: ${list(recommended)}`);
        if (optional.length > 0) say(`Not selected, optional: ${list(optional)}`);
        for (const conflict of conflicts) {
            say(`Conflict ${conflict.id} (${conflict.findingIds.join(", ")}): ${conflict.summary}`);
            for (const option of conflict.options) {
                say(
                    `  option ${option.initiativeId ?? "without an initiative"}${option.initiativeId && initiativeIds.includes(option.initiativeId) ? " (selected)" : ""}: ${option.description}`
                );
            }
            say(
                "  not decided by the plan: select at most one of its options with --select <id,id>"
            );
        }
        for (const merge of merges)
            say(`Merged: ${merge.findingIds.join(", ")} into ${merge.into} (${merge.reason})`);
        for (const entry of distinct)
            say(`Same code, kept apart: ${entry.findingIds.join(", ")} (${entry.reason})`);
        if (plan.deferred.length > 0)
            say(
                `Deferred findings: ${plan.deferred.map((d) => `${d.findingId} (${d.reason})`).join("; ")}`
            );
        io.out("");
        io.out(`The plan as a document: ${audit.rel}/plan.md`);
        io.out(`Digest: ${digest}`);
        io.out(`Only the operator can approve this, by typing: /refactor:approve ${digest}`);
    },

    async advance(args, cwd, io, options) {
        const context = await requireAudit(cwd);
        const { from, to, committed } = await advanceAudit(context, options);
        io.out(`advanced: ${from} → ${to}`);
        if (to === "closed") {
            io.out(
                committed
                    ? `committed: ${artifactRoot(context.config)}/ (the audit's folder and the backlog)`
                    : "nothing was left to commit"
            );
            io.out(
                `report: ${context.audit.rel}/report.md; backlog: ${backlogPath(context.config)}`
            );
        }
    },

    async decide(args, cwd, io, options) {
        if (args.length > 0) return EXIT_USAGE;
        for (const line of await decideByDelegation(await requireAudit(cwd), options))
            io.out(`decided: ${line}`);
    },
    async package(args, cwd, io, options) {
        const { flags, rest } = parseArgs(args);
        const context = await requireAudit(cwd);
        const settings = { ...options, withServices: flags["--with-services"] };
        if (rest[0] === "start") {
            const { id, landed, lost } = await startPackage(context, settings);
            if (lost) io.out(`not taken over: what was done ahead for ${id} (${plain(lost)})`);
            if (landed) io.out(`taken over: ${id}, implemented ahead`);
            io.out(`active work package: ${id}`);
        } else if (rest[0] === "ahead") {
            const { begun, lost } = await beginAhead(context, settings);
            if (lost.length > 0) io.out(`given up: the agents at work on ${lost.join(", ")}`);
            io.out(`implemented ahead from here: ${begun.join(", ") || "nothing more"}`);
        } else if (rest[0] === "wait") {
            const finished = await waitForLane(context, settings);
            io.out(`implemented ahead: ${finished.join(", ") || "none has finished yet"}`);
        } else if (rest[0] === "check") {
            const { id, diffHash, files, criteria } = await checkPackage(context, settings);
            for (const line of files) io.out(`file request: ${plain(line)}`);
            io.out(
                `checked: ${id} stays inside its paths and no check regressed (diffHash ${diffHash})`
            );
            if (!(await grantOf(context, options)).holds) {
                for (const criterion of criteria) io.out(`criterion: ${plain(criterion)}`);
                io.out(
                    `if a criterion needs a run that is not among these checks, do it now and record its saved output before the verifier starts: package evidence <absolute path to a .txt or .log file>`
                );
            }
        } else if (rest[0] === "evidence") {
            const { id, file } = await recordRun(context, rest[1], settings);
            io.out(`recorded: a run for ${id}, in ${file}`);
            io.out("look at the status again before the verifier starts: its brief names the run");
        } else if (rest[0] === "settle") {
            const { id, commit, overruled, delegated, sentBack } = await settlePackage(
                context,
                settings
            );
            if (sentBack) io.out(`settled: ${plain(sentBack)}`);
            else
                io.out(
                    `settled: ${id} is committed as ${commit}${overruled ? ` (the verifier's fail was overruled by ${delegated ? "delegation" : "the operator"}: ${plain(overruled)})` : ""}`
                );
        } else if (rest[0] === "drop") {
            const done = await dropPackages(context, settings);
            if (done.length === 0)
                io.out("dropped: nothing (no work package is waiting to be set aside)");
            for (const { id, reason, undone, left, kept } of done) {
                io.out(
                    `dropped: ${id} (${plain(reason)})${undone.length > 0 ? `; its change is kept in ${kept} and undone in ${some(undone)}` : ""}`
                );
                if (left.length > 0) {
                    io.out(
                        `  left as they are, not changed by the implementer: ${some(left)}. Revert or commit them yourself before the audit goes on`
                    );
                }
            }
        } else return EXIT_USAGE;
    },

    async report(args, cwd, io, options) {
        const { flags } = parseArgs(args);
        const context = await requireAudit(cwd, "close");
        const { root, config, audit, state } = context;
        state.closing = state.analysis
            ? []
            : runChecks(root, config, ["impacted", "full"], {
                  withServices: flags["--with-services"],
              }).results;
        const grant = await grantOf(context, options);
        if (grant.holds) {
            if (state.autonomous?.grantedAt !== grant.record.grantedAt)
                state.autonomous = { grantedAt: grant.record.grantedAt, issued: [] };
            state.autonomous.closingRuns = (state.autonomous.closingRuns ?? 0) + 1;
        }
        await saveState(context);
        await writeCoverage(context);
        const { record } = await approvalProblems(context, options);
        writeText(
            join(audit.dir, "report.md"),
            await buildMarkdown(context, record, { close: true })
        );
        await writeSummary(context, options);
        io.out(`report: ${audit.rel}/report.md`);
    },

    async methods(args, cwd, io) {
        const { methods } = await loadCatalogue();
        io.out(`methods: ${methods.length}`);
        for (const { name, kind, appliesTo, technology, reportOnly } of methods)
            io.out(
                `  ${name} (${kind}; applies to ${appliesTo.join(", ")} files${technology ? ` of packages that use ${technology}` : ""}${reportOnly ? "; report only" : ""})`
            );
    },

    async retrospective(args, cwd, io) {
        const { flags, rest } = parseArgs(args, ["--audit"]);
        if (rest.length > 0) return EXIT_USAGE;
        const { context, closed } = await requireClosed(cwd);
        const wanted = flags["--audit"];
        const target = Object.hasOwn(flags, "--audit")
            ? closed.contexts.find(({ audit }) => audit.id === wanted)
            : closed.contexts.at(-1);
        if (!target) {
            throw new Problems([
                `"${wanted}" is no closed audit of this repository (closed: ${closed.contexts.map(({ audit }) => audit.id).join(", ")})`,
            ]);
        }
        const { rel, kept } = await writeRetrospective(target);
        io.out(`retrospective: ${rel} (audit ${target.audit.id})`);
        io.out(kept ? "judgement: kept as it was written" : "judgement: not written yet");
        io.out(`artifacts: ${target.audit.rel}/; backlog: ${backlogPath(context.config)}`);
    },

    async practices(args, cwd, io) {
        if (args.length > 0) return EXIT_USAGE;
        const { context, closed } = await requireClosed(cwd);
        const { rel, kept, items, audits } = await writePractices(context, closed);
        io.out(`practices: ${rel} (${audits} closed audits, ${items} confirmed items)`);
        io.out(kept ? "proposals: kept as they were written" : "proposals: none written yet");
    },

    async backlog(args, cwd, io) {
        if (args[0] === "resolve") return resolveInBacklog(args.slice(1), cwd, io);
        if (args.length > 0) return EXIT_USAGE;
        const context = await requireContext(cwd);
        const backlog = await readBacklog(context);
        const counts = {};
        for (const { status } of backlog.items) counts[status] = (counts[status] ?? 0) + 1;
        io.out(
            `backlog: ${backlog.items.length} items in ${backlogPath(context.config)}${backlog.items.length === 0 ? " (no audit has closed yet)" : ""}`
        );
        for (const [status, n] of Object.entries(counts).sort()) io.out(`  ${status}: ${n}`);
        for (const item of backlog.items.filter(({ status }) => OPEN_STATUSES.includes(status)))
            io.out(
                `  open: ${item.id} (${item.status}) ${plain(item.title)}: ${plain(some(item.paths))}`
            );
    },
};

/** A state document with everything but the audit's own facts, also used to check an id. */
const EMPTY_STATE = {
    schemaVersion: 1,
    seal: "0".repeat(64),
    auditId: "x",
    pluginVersion: "0.0.0",
    configHash: "0".repeat(64),
    repository: { baseCommit: "0".repeat(40), branch: "x" },
    scope: [],
    stage: "preflight",
    baseline: [],
    history: [],
    workPackages: [],
    activeWorkPackage: null,
};

/**
 * Runs one command.
 *
 * @param {string[]} argv The arguments after the program name.
 * @param {{ cwd?: string, io?: Output, home?: string, now?: Date }} [options] `home` and
 *   `now` are for tests: where the approval records and session markers live, and the clock.
 * @returns {Promise<number>} The exit code.
 */
export async function main(argv, { cwd = process.cwd(), io = CONSOLE, ...given } = {}) {
    // `--session <id>` may stand anywhere; a value that is no session id (an unfilled
    // placeholder, nothing at all) means the caller is not checked
    const at = argv.indexOf("--session");
    const session = at === -1 ? undefined : argv[at + 1];
    const [command, ...args] = (
        at === -1 ? argv : argv.filter((_, i) => i !== at && i !== at + 1)
    ).filter((arg) => arg !== "--continue");
    // Only a command that changes an audit goes on; `digest` shows the plan and stops there
    const goesOn = argv.includes("--continue") && CHANGING.has(command) && command !== "digest";
    let admitted = false;
    const options = { ...given, session };
    try {
        if (command === "version") {
            io.out(pluginVersion());
            return EXIT_OK;
        }
        if (command === "validate") return await runValidate(args, cwd, io);
        if (command === "status") return await runStatus(cwd, io, options);
        if (Object.hasOwn(COMMANDS, command)) {
            if (
                CHANGING.has(command) &&
                hooksSeen(repositoryRoot(cwd), session, options) === "not-seen"
            ) {
                throw new Problems([
                    `the plugin's hooks left no record of session ${session}: they did not run when this session's /refactor: command was typed, so nothing an agent does here would be guarded or logged. Start Claude Code with the plugin enabled (its hooks included) and run the audit command again`,
                ]);
            }
            admitted = true;
            const code = (await COMMANDS[command](args, cwd, io, options)) ?? EXIT_OK;
            if (code === EXIT_USAGE) io.err(USAGE);
            if (!goesOn || code !== EXIT_OK) return code;
            return await goOn(cwd, io, options, {
                checked: command === "package" && args[0] === "check",
            });
        }
    } catch (error) {
        if (!(error instanceof Problems)) {
            // Something the command could not get past (git missing, a file it cannot read):
            // one line, not a stack; REFACTOR_DEBUG=1 shows where it came from
            io.err(`refactor-audit ${command}: failed: ${String(error.message).split("\n")[0]}`);
            if (process.env.REFACTOR_DEBUG) io.err(String(error.stack));
            return EXIT_USAGE;
        }
        const code = refused(command, error, io);
        // What the refusal leaves to be done, without the caller having to ask
        if (goesOn && admitted) {
            io.out("");
            await runStatus(cwd, io, options);
        }
        return code;
    }
    io.err(USAGE);
    return EXIT_USAGE;
}

/**
 * True when this file is the program being run. Both sides are real paths: Node resolves
 * symlinks for the module but leaves the argument as typed, and the plugin is often reached
 * through one (a linked checkout, a temporary directory).
 *
 * @returns {boolean}
 */
function isMainModule() {
    try {
        return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
    } catch {
        return false;
    }
}

if (isMainModule()) {
    process.exitCode = await main(process.argv.slice(2));
}
