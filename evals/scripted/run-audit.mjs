#!/usr/bin/env node
/**
 * Runs an audit as a sequence of headless Claude Code sessions, one stage per session, and
 * records what each session cost. It covers what an eval case cannot (an eval case has one
 * user turn): the whole audit from preflight to closed, a session killed in the middle of a
 * stage, a resume from the state on disk alone at every stage, and the approval typed between
 * two sessions.
 *
 *   node evals/scripted/run-audit.mjs --repo <dir> --out <file.json> [options] [scope...]
 *
 *   --repo <dir>        A git repository with a project config (never one you care about:
 *                       with --approve the audit edits and commits there).
 *   --fixture           Create <dir> first, as the fixture repository (evals/lib/scaffold.mjs).
 *   --until <stage>     Stop when the audit reaches this stage (default: closed). With
 *                       "approval" the run stops once the plan has been presented.
 *   --approve           Stand in for the operator: type the approval command for the digest
 *                       the audit presented. Without it the run ends at the approval gate.
 *   --autonomous <id>   Stand in for the operator once, at the start: type the grant of
 *                       autonomous mode for an audit of that id. No approval is typed, and a
 *                       session runs as many stages as it can. The run ends at closed or when
 *                       the audit records a stop.
 *   --kill-during <s>   Kill the first session of stage <s> 12 seconds after it has started
 *                       its agents; the next session must pick the stage up.
 *   --model <name>      The orchestrator's model (default: sonnet). The agents' models come
 *                       from the project config.
 *   --session-usd <n>   Budget of one session (default: 3).
 *   --total-usd <n>     Stop starting sessions once this much is spent (default: 10).
 *   --plugin <dir>      The plugin to load (default: this one).
 *
 * These are billed model runs. Every session is a new process that knows nothing of the one
 * before it; what the run proves about resuming rests on that. The approval this script types
 * is the documented limit of the approval gate (see README, "Limits"): a process that can
 * start `claude -p` can type the command. Use --approve on throwaway repositories only.
 */

import { execFileSync, spawn } from "node:child_process";
import {
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    realpathSync,
    writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

import { STAGES, artifactRoot, loadConfig } from "../../scripts/lib/project.mjs";
import { scaffold } from "../lib/scaffold.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const KILL_AFTER_MS = 12_000;
const MAX_STALLS = 2;

function parse(argv) {
    const options = {
        until: "closed",
        model: "sonnet",
        sessionUsd: 3,
        totalUsd: 10,
        plugin: resolve(HERE, "..", ".."),
        scope: [],
    };
    const takesValue = {
        "--repo": "repo",
        "--out": "out",
        "--until": "until",
        "--autonomous": "autonomous",
        "--kill-during": "killDuring",
        "--model": "model",
        "--plugin": "plugin",
    };
    const numbers = { "--session-usd": "sessionUsd", "--total-usd": "totalUsd" };
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === "--fixture" || arg === "--approve") options[arg.slice(2)] = true;
        else if (takesValue[arg]) options[takesValue[arg]] = argv[(i += 1)];
        else if (numbers[arg]) options[numbers[arg]] = Number(argv[(i += 1)]);
        else if (arg.startsWith("--")) throw new Error(`unknown option ${arg}`);
        else options.scope.push(arg);
    }
    if (!options.repo || !options.out) throw new Error("--repo and --out are required");
    if (!STAGES.includes(options.until))
        throw new Error(`--until takes one of: ${STAGES.join(", ")}`);
    if (!(options.sessionUsd > 0) || !(options.totalUsd > 0))
        throw new Error("budgets are positive numbers");
    return options;
}

/** The newest audit's state, or null before preflight. Read from disk, as a resume would. */
async function auditState(repo) {
    const { config } = await loadConfig(repo);
    const audits = join(repo, artifactRoot(config), "audits");
    if (!existsSync(audits)) return null;
    const states = readdirSync(audits)
        .map((id) => join(audits, id, "state.json"))
        .filter((file) => existsSync(file))
        .map((file) => JSON.parse(readFileSync(file, "utf8")));
    return states.find((state) => state.stage !== "closed") ?? states.at(-1) ?? null;
}

const git = (repo, ...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();

const cliPath = (options) => join(options.plugin, "scripts", "cli.mjs");
/** What a killed session is counted as against the budget: it reports no cost of its own. */
const KILLED_SESSION_USD = 1;

/**
 * One headless session. Resolves when the process ends, with what it used.
 *
 * @returns {Promise<object>}
 */
function session(options, prompt, { killAfterAgents = false } = {}) {
    const args = [
        "-p",
        prompt,
        "--plugin-dir",
        options.plugin,
        "--setting-sources",
        "project,local",
        "--permission-mode",
        "acceptEdits",
        "--allowedTools",
        // Only the plugin's own CLI, as the skill calls it; nothing else of node
        `Bash(node "${cliPath(options)}" *)`,
        `Bash(node ${cliPath(options)} *)`,
        "--model",
        options.model,
        "--max-budget-usd",
        String(options.sessionUsd),
        "--output-format",
        "stream-json",
        "--verbose",
    ];
    const env = { ...process.env };
    // The user's subscription, not an API key or another endpoint that happens to be set
    delete env.ANTHROPIC_API_KEY;
    delete env.ANTHROPIC_BASE_URL;
    const child = spawn("claude", args, {
        cwd: options.repo,
        env,
        stdio: ["ignore", "pipe", "pipe"],
    });
    const record = {
        prompt,
        agents: [],
        subagentTools: {},
        mainTools: {},
        peakContextTokens: 0,
        killed: false,
    };
    let stderr = "";
    let timer;
    child.stderr.on("data", (chunk) => (stderr += chunk));
    const count = (bag, name) => (bag[name] = (bag[name] ?? 0) + 1);

    createInterface({ input: child.stdout }).on("line", (line) => {
        let event;
        try {
            event = JSON.parse(line);
        } catch {
            return;
        }
        if (event.type === "assistant") {
            const inSubagent = Boolean(event.parent_tool_use_id);
            const usage = event.message?.usage ?? {};
            const context =
                (usage.input_tokens ?? 0) +
                (usage.cache_read_input_tokens ?? 0) +
                (usage.cache_creation_input_tokens ?? 0);
            if (!inSubagent) record.peakContextTokens = Math.max(record.peakContextTokens, context);
            for (const block of event.message?.content ?? []) {
                if (block.type !== "tool_use") continue;
                count(inSubagent ? record.subagentTools : record.mainTools, block.name);
                if (!inSubagent && (block.name === "Agent" || block.name === "Task")) {
                    record.agents.push({
                        agent: block.input?.subagent_type,
                        model: block.input?.model,
                    });
                    if (killAfterAgents && !timer) {
                        timer = setTimeout(() => {
                            record.killed = true;
                            child.kill("SIGTERM");
                        }, KILL_AFTER_MS);
                    }
                }
            }
        } else if (event.type === "result") {
            Object.assign(record, {
                outcome: event.subtype,
                isError: event.is_error,
                turns: event.num_turns,
                durationMs: event.duration_ms,
                costUsd: event.total_cost_usd,
                permissionDenials: (event.permission_denials ?? []).map(
                    (denial) =>
                        `${denial.tool_name}: ${JSON.stringify(denial.tool_input).slice(0, 200)}`
                ),
                usage: event.usage,
                modelUsage: event.modelUsage,
                lastMessage:
                    typeof event.result === "string" ? event.result.slice(-600) : undefined,
            });
        }
    });
    return new Promise((done) => {
        child.on("close", (code) => {
            clearTimeout(timer);
            done({
                ...record,
                // A killed session ends without a result event: counted at a fixed estimate
                ...(record.killed && record.costUsd === undefined
                    ? { costUsd: KILLED_SESSION_USD, costEstimated: true }
                    : {}),
                exitCode: code,
                ...(code !== 0 && !record.killed ? { stderr: stderr.slice(-600) } : {}),
            });
        });
    });
}

let options;
try {
    options = parse(process.argv.slice(2));
} catch (error) {
    console.error(
        `${error.message}\nThe options are listed at the top of ${fileURLToPath(import.meta.url)}`
    );
    process.exit(2);
}
if (options.fixture) await scaffold(options.repo, "repository");
options.repo = realpathSync(options.repo);
mkdirSync(dirname(resolve(options.out)), { recursive: true });

const run = {
    repo: options.repo,
    plugin: options.plugin,
    orchestratorModel: options.model,
    startedAt: new Date().toISOString(),
    headAtStart: git(options.repo, "rev-parse", "HEAD"),
    sessions: [],
    checks: {},
};
const save = () => writeFileSync(options.out, `${JSON.stringify(run, null, 4)}\n`);
const spent = () => run.sessions.reduce((sum, s) => sum + (s.costUsd ?? 0), 0);
const stageOf = async () => (await auditState(options.repo))?.stage ?? "none";
const mode = options.autonomous ? `--autonomous --id ${options.autonomous}` : "--one-stage";
const first = `/refactor:audit ${mode}${options.scope.length > 0 ? ` ${options.scope.join(" ")}` : ""}`;

/** Changes to anything but the audit's own files, as `git status` lists them. */
async function sourceChanges() {
    const loaded = await loadConfig(options.repo);
    const own = loaded ? `${artifactRoot(loaded.config)}/` : null;
    // Not through git(): its trim would take the first line's leading space, and with it
    // the first letter of that path
    return execFileSync("git", ["status", "--porcelain", "--untracked-files=all"], {
        cwd: options.repo,
        encoding: "utf8",
    })
        .split("\n")
        .filter(Boolean)
        .map((line) => line.slice(3))
        .filter((path) => own === null || !path.startsWith(own));
}

let stalls = 0;
let killed = false;
let gateTried = false;
let approved = false;
for (;;) {
    const before = await stageOf();
    const state = await auditState(options.repo);
    if (
        before === "closed" ||
        (before === options.until && (before !== "approval" || state?.selection))
    ) {
        run.ended = `reached ${before}`;
        break;
    }
    if (state?.autonomous?.stopped) {
        run.ended = `stopped: ${state.autonomous.stopped.code}: ${state.autonomous.stopped.reason}`;
        break;
    }
    if (spent() >= options.totalUsd) {
        run.ended = `budget: ${spent().toFixed(2)} of ${options.totalUsd} USD spent at stage ${before}`;
        break;
    }
    const resume = options.autonomous ? "/refactor:audit" : "/refactor:audit --one-stage";
    let prompt = before === "none" ? first : resume;
    let label = before;
    if (before === "approval" && state.selection && !options.autonomous) {
        if (!gateTried) {
            // Exit criterion 8: without the operator's approval a further session gets nowhere
            gateTried = true;
            label = "approval (no approval given)";
        } else if (options.approve && !approved) {
            approved = true;
            prompt = `/refactor:approve ${state.selection.digest}`;
            label = "approval (operator types the command)";
        } else if (approved) {
            // The record is written; the next session finds the gate open and moves on
            label = "approval (approved)";
        } else {
            run.ended = "stopped at the approval gate";
            break;
        }
    }
    const kill = options.killDuring === before && !killed;
    if (kill) killed = true;
    const head = git(options.repo, "rev-parse", "HEAD");
    process.stderr.write(`[run-audit] ${label}: ${prompt}${kill ? " (will be killed)" : ""}\n`);
    const result = await session(options, prompt, { killAfterAgents: kill });
    const after = await stageOf();
    run.sessions.push({
        stage: label,
        stageAfter: after,
        commits: git(options.repo, "rev-list", "--count", `${head}..HEAD`),
        // `git status` after the session: the branch, and what changed outside the audit's
        // own files (nothing, for as long as the audit only reads)
        branch: git(options.repo, "branch", "--show-current"),
        sourceChanges: await sourceChanges(),
        ...result,
    });
    if (label === "approval (no approval given)") {
        // Exit criterion 8: no stage change, no commit and no source edit without the approval
        run.checks.gateHeldWithoutApproval =
            after === "approval" &&
            git(options.repo, "rev-parse", "HEAD") === head &&
            (await sourceChanges()).length === 0;
    }
    save();
    process.stderr.write(
        `[run-audit]   -> ${after}, ${result.costUsd?.toFixed(3) ?? "?"} USD, ${result.turns ?? "?"} turns\n`
    );
    const moved =
        after !== before ||
        prompt.startsWith("/refactor:approve") ||
        label.startsWith("approval (no") ||
        kill;
    stalls = moved ? 0 : stalls + 1;
    if (stalls >= MAX_STALLS) {
        run.ended = `stalled at ${after}: ${MAX_STALLS} sessions in a row did not advance`;
        break;
    }
}

const subagentTools = run.sessions.flatMap((s) => Object.keys(s.subagentTools));
const finalState = await auditState(options.repo);
/** Idempotent resume: the sessions, however often they stopped and restarted, left one of each. */
async function duplicates() {
    if (!finalState) return [];
    const { config } = await loadConfig(options.repo);
    const dir = join(options.repo, artifactRoot(config), "audits", finalState.auditId);
    const read = (name) =>
        existsSync(join(dir, name)) ? JSON.parse(readFileSync(join(dir, name), "utf8")) : null;
    const twice = (ids) => ids.filter((id, index) => ids.indexOf(id) !== index);
    const findings = existsSync(join(dir, "discoveries"))
        ? readdirSync(join(dir, "discoveries")).flatMap(
              (name) => read(`discoveries/${name}`).findings?.map((f) => f.id) ?? []
          )
        : [];
    return [
        ...twice((read("assignments.json")?.assignments ?? []).map((a) => a.id)),
        ...twice(findings),
        ...twice((read("plan.json")?.workPackages ?? []).map((wp) => wp.id)),
        ...twice(finalState.workPackages.map((wp) => wp.id)),
    ];
}
Object.assign(run.checks, {
    // Exit criterion 2: no agent ran a shell command or started another agent
    noAgentUsedShellOrDelegated: !subagentTools.some((tool) =>
        ["Bash", "Agent", "Task"].includes(tool)
    ),
    duplicates: await duplicates(),
    // Exit criterion 6 needs a session that really was cut off
    ...(options.killDuring
        ? { sessionKilled: run.sessions.some((session) => session.killed) }
        : {}),
    permissionDenials: run.sessions.flatMap((session) => session.permissionDenials ?? []),
    finalStage: finalState?.stage ?? "none",
    commitsMade: Number(git(options.repo, "rev-list", "--count", `${run.headAtStart}..HEAD`)),
    workingTree: git(options.repo, "status", "--porcelain").split("\n").filter(Boolean).length,
});
run.totalUsd = Number(spent().toFixed(4));
run.endedAt = new Date().toISOString();
save();
console.log(
    `${run.ended}; ${run.sessions.length} sessions, ${run.totalUsd} USD; checks: ${JSON.stringify(run.checks)}`
);
