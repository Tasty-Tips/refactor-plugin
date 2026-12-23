/**
 * Test access to the fixture audit (`evals/lib/scaffold.mjs`): a fresh copy of the fixture
 * repository at a given point of the canned audit, the CLI run in-process against it, and the
 * hooks run as Claude Code runs them (a process, hook input on stdin). Approval records go to
 * a temporary home, never the user's. Each point is built once and copied per test.
 */

import { spawnSync } from "node:child_process";
import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { AUDIT_ID, AUDIT_REL, scaffold } from "../../evals/lib/scaffold.mjs";
import { main } from "../../scripts/cli.mjs";
import { recordFile } from "../../scripts/lib/approval.mjs";
import { sealOf } from "../../scripts/lib/state.mjs";

export { AUDIT_ID, AUDIT_REL };
export const PLUGIN_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

const base = realpathSync(mkdtempSync(join(tmpdir(), "refactor-plugin-fixture-")));
/** The home directory the tests' approval records live under. */
export const HOME = join(base, "home");
const templates = new Map();
let copies = 0;

/** Removes everything the helpers created. Call from `after`. */
export const cleanup = () => rmSync(base, { recursive: true, force: true });

/**
 * @param {string} [point] A point of the canned audit (see scaffold.mjs).
 * @param {string} [mutation]
 * @param {{ name: string, configure: (config: any) => void }} [variant] The fixture with
 *   another project config, under a name of its own.
 * @returns {Promise<{ root: string, digest?: string }>} A private copy of the fixture there.
 */
export async function fixture(point = "repository", mutation = undefined, variant = undefined) {
    const key = `${point}_${mutation ?? "plain"}_${variant?.name ?? "plain"}`;
    if (!templates.has(key)) {
        templates.set(
            key,
            await scaffold(join(base, "templates", key), point, {
                home: HOME,
                mutation,
                configure: variant?.configure,
            })
        );
    }
    const template = templates.get(key);
    const target = join(base, "copies", String((copies += 1)));
    cpSync(template.target, target, { recursive: true });
    const root = realpathSync(target);
    const record = recordFile(template.target, AUDIT_ID, HOME);
    if (existsSync(record)) {
        mkdirSync(dirname(recordFile(root, AUDIT_ID, HOME)), { recursive: true });
        cpSync(record, recordFile(root, AUDIT_ID, HOME));
    }
    return { root, digest: template.digest };
}

/** Runs the CLI in-process in `root` and collects what it printed. */
export async function cli(root, ...argv) {
    const out = [];
    const err = [];
    const io = { out: (line) => out.push(line), err: (line) => err.push(line) };
    const code = await main(argv, { cwd: root, io, home: HOME });
    return { code, out: out.join("\n"), err: err.join("\n") };
}

/**
 * Runs one hook as Claude Code does.
 *
 * @param {string} mode
 * @param {object | string} input The hook input (a string is sent as it is).
 * @param {string} root The project directory.
 * @returns {{ status: number, output: any, stderr: string }} `output` is the parsed JSON the
 *   hook printed, or null when it printed nothing.
 */
export function hook(mode, input, root) {
    const run = spawnSync(process.execPath, [join(PLUGIN_ROOT, "hooks", "hook.mjs"), mode], {
        input: typeof input === "string" ? input : JSON.stringify({ cwd: root, ...input }),
        encoding: "utf8",
        env: { ...process.env, HOME, CLAUDE_PROJECT_DIR: root },
    });
    return {
        status: run.status,
        output: run.stdout ? JSON.parse(run.stdout) : null,
        stderr: run.stderr,
    };
}

/** The hook input of a write by `agent` (a role name, or null for the main session). */
export const write = (agent, path, tool = "Write") => ({
    hook_event_name: "PreToolUse",
    tool_name: tool,
    tool_input: tool === "NotebookEdit" ? { notebook_path: path } : { file_path: path },
    ...(agent ? { agent_type: `refactor:${agent}`, agent_id: `test-${agent}` } : {}),
});

/** The decision of a write guard run: "deny", "allow" or "pass", and the reason. */
export function verdict(result) {
    const output = result.output?.hookSpecificOutput;
    return {
        decision: output?.permissionDecision ?? "pass",
        reason: output?.permissionDecisionReason ?? "",
    };
}

/** Reads, changes and writes back one JSON file of the repository. */
export function editJson(root, rel, change) {
    const file = join(root, rel);
    const document = JSON.parse(readFileSync(file, "utf8"));
    change(document);
    writeFileSync(file, `${JSON.stringify(document, null, 4)}\n`);
}

/**
 * Changes the audit's state and seals it again, as only the CLI can: for tests of what the
 * gates make of a state the CLI itself could have written. `editJson` on the state file is
 * the hand edit, which the seal refuses.
 */
export function editState(root, change, rel = `${AUDIT_REL}/state.json`) {
    editJson(root, rel, (state) => {
        change(state);
        state.seal = sealOf(state);
    });
}
