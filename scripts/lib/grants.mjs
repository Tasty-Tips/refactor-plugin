/**
 * The operator's grant of autonomous mode to one audit. Typed as the audit command itself,
 *
 *   /refactor:audit --autonomous --id <audit id> [paths]
 *
 * and recorded by the plugin's prompt hook beside the approval records, outside the
 * repository, where no tool writes. It is bound to that audit's id, base commit, branch and
 * scope. While it holds, the decisions that otherwise wait for the operator (approve or
 * decline the plan, overrule or drop a failed work package) are made by the audit's decision
 * agent and by fixed rules, and recorded as delegated. `/refactor:revoke <audit id>` ends it,
 * and so does the close of the audit. It widens nothing else: paths, checks, independent
 * verification and local commits stay as they are.
 */

import { existsSync, readdirSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";

import { currentBranch, headCommit } from "./git.mjs";
import { textHash } from "./hashing.mjs";
import { realPath } from "./paths.mjs";
import { baseBranch } from "./preflight.mjs";
import {
    Problems,
    artifactRoot,
    isAuditId,
    readArtifact,
    stateDir,
    writeArtifact,
} from "./project.mjs";

export const AUTONOMOUS_FLAG = "--autonomous";
/** The whole prompt must be this command. */
export const REVOKE_COMMAND =
    /^\/refactor:revoke[ \t]+([A-Za-z0-9][A-Za-z0-9._-]{0,79})[ \t\r\n]*$/;
const ONE_PATH = /^(?![/~-])(?![A-Za-z]:)[^\\"'`$;&|<>*?\s]+$/;

/** "packages/core/", "./packages/core" and "packages/core" are one path, named once. */
export const scopeOf = (paths) =>
    [
        ...new Set(
            paths.map((path) =>
                path
                    .split("/")
                    .filter((segment) => segment !== "" && segment !== ".")
                    .join("/")
            )
        ),
    ].filter(Boolean);

/** @returns {string} The grant's path: per repository (by real path) and per audit. */
export const grantFile = (root, auditId, home) =>
    join(stateDir(home), "grants", textHash(realPath(root)).slice(0, 16), `${auditId}.json`);

/** @returns {boolean} True when a typed audit command asks for autonomous mode. */
export const asksForAutonomy = (prompt) =>
    /^\/refactor:audit\s/.test(prompt) && prompt.split(/\s+/).includes(AUTONOMOUS_FLAG);

/**
 * @param {string} prompt An audit command that asks for autonomous mode, as typed.
 * @returns {{ id: string, scope: string[] }}
 * @throws {Problems} When it is anything but the command, an id and paths.
 */
export function parseGrant(prompt) {
    const typed = prompt.trim();
    if (/[\r\n]/.test(typed)) throw new Problems(["the command stands on one line"]);
    const [, ...words] = typed.split(/[ \t]+/);
    let id;
    const paths = [];
    for (let index = 0; index < words.length; index += 1) {
        const word = words[index];
        if (word === AUTONOMOUS_FLAG) continue;
        if (word === "--id" && id === undefined) id = words[(index += 1)] ?? "";
        else if (word.startsWith("-"))
            throw new Problems([
                `${word} does not go with ${AUTONOMOUS_FLAG} (it takes --id <audit id> and paths)`,
            ]);
        else if (!ONE_PATH.test(word) || word.split("/").includes(".."))
            throw new Problems([`"${word}" is not a plain path inside the repository`]);
        else paths.push(word);
    }
    if (!id)
        throw new Problems([`${AUTONOMOUS_FLAG} needs --id <audit id>: a grant is for one audit`]);
    if (!isAuditId(id) || id.length > 80) throw new Problems([`"${id}" cannot be an audit's id`]);
    return { id, scope: scopeOf(paths) };
}

const sameScope = (a, b) => [...a].sort().join("\n") === [...b].sort().join("\n");

/**
 * @param {any} record A grant.
 * @param {{ auditId: string, branch: string, baseCommit: string, scope: string[] }} audit
 * @returns {string | null} Why it does not cover that audit, or null.
 */
export function grantProblem(record, { auditId, branch, baseCommit, scope }) {
    if (record.revokedAt) return `the operator revoked it at ${record.revokedAt}`;
    if (record.auditId !== auditId) return "it belongs to another audit";
    if (record.branch !== branch) return `it is for branch ${record.branch}, not ${branch}`;
    if (record.baseCommit !== baseCommit) return "it was given on another base commit";
    if (!sameScope(record.scope, scope)) return "it is for another scope";
    return null;
}

/**
 * The grant of the open audit, as it stands.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string }} [options]
 * @returns {Promise<{ holds: boolean, record: any | null, problem: string | null }>}
 *   `problem` is null when it holds and when the audit has none.
 */
export async function grantOf(context, { home } = {}) {
    const { root, audit, state } = context;
    const none = { holds: false, record: null, problem: null };
    if (!audit || state.analysis) return none;
    const file = grantFile(root, audit.id, home);
    if (!existsSync(file)) return none;
    let record;
    try {
        record = await readArtifact(file, "grant", "the autonomy grant");
    } catch (error) {
        if (!(error instanceof Problems)) throw error;
        return { ...none, problem: error.problems.join("; ") };
    }
    const problem = grantProblem(record, {
        auditId: audit.id,
        branch: currentBranch(root),
        baseCommit: state.repository.baseCommit,
        scope: state.scope,
    });
    return { holds: problem === null, record, problem };
}

/**
 * The grant given to an audit that does not exist yet, for preflight.
 *
 * @throws {Problems} When there is none, or it is for something else.
 */
export async function requireGrant(root, audit, { home } = {}) {
    const file = grantFile(root, audit.auditId, home);
    if (!existsSync(file))
        throw new Problems([
            `no grant of autonomous mode is on record for audit ${audit.auditId}: only the operator gives one, by typing /refactor:audit ${AUTONOMOUS_FLAG} --id ${audit.auditId} and the paths`,
        ]);
    const problem = grantProblem(await readArtifact(file, "grant", "the autonomy grant"), audit);
    if (problem) throw new Problems([`the grant of autonomous mode does not hold: ${problem}`]);
}

/**
 * Records the operator's grant. Typed again for an audit it still covers, it stays the one
 * it was, unless the audit had stopped under it: then it is given anew, and the audit goes on.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ id: string, scope: string[] }} asked
 * @param {{ home?: string, sessionId?: string, now?: Date }} [options]
 * @returns {Promise<{ record: any, kept: boolean }>}
 * @throws {Problems} When the audit it names cannot run autonomously.
 */
export async function giveGrant(
    context,
    { id, scope },
    { home, sessionId, now = new Date() } = {}
) {
    const { root, config, audit, state } = context;
    const file = grantFile(root, id, home);
    const branch = currentBranch(root);
    if (!branch) throw new Problems(["HEAD is detached: check out the audit's branch first"]);
    let bound;
    if (audit) {
        if (state.analysis)
            throw new Problems([
                `analysis ${audit.id} is open: an analysis ends in a report and leaves nothing to decide`,
            ]);
        if (audit.id !== id) throw new Problems([`audit ${audit.id} is open here, not ${id}`]);
        if (branch !== state.repository.branch)
            throw new Problems([`the audit runs on ${state.repository.branch}, this is ${branch}`]);
        if (scope.length > 0 && !sameScope(scope, state.scope))
            throw new Problems([
                `audit ${id} covers ${state.scope.join(", ") || "the whole repository"}, not ${scope.join(", ")}`,
            ]);
        bound = { branch, baseCommit: state.repository.baseCommit, scope: state.scope };
        const grant = await grantOf(context, { home });
        const stopped =
            state.autonomous?.stopped && state.autonomous.grantedAt === grant.record?.grantedAt;
        if (grant.holds && !stopped) return { record: grant.record, kept: true };
    } else {
        if (existsSync(join(root, artifactRoot(config), "audits", id)))
            throw new Problems([`audit ${id} is closed already: name a new id`]);
        const onBase = branch === baseBranch(root, config).name;
        bound = {
            branch: onBase ? `refactor/${id}` : branch,
            baseCommit: headCommit(root),
            scope,
        };
    }
    const record = {
        schemaVersion: 1,
        auditId: id,
        ...bound,
        grantedAt: now.toISOString(),
        ...(sessionId ? { sessionId } : {}),
    };
    await writeArtifact(file, "grant", record);
    return { record, kept: false };
}

/**
 * Records that the operator took the grant back.
 *
 * @throws {Problems} When there is none in force.
 */
export async function revokeGrant(context, id, { home, now = new Date() } = {}) {
    const file = grantFile(context.root, id, home);
    if (!existsSync(file)) throw new Problems([`audit ${id} has no grant of autonomous mode`]);
    const record = await readArtifact(file, "grant", "the autonomy grant");
    if (record.revokedAt) throw new Problems([`it is revoked already, at ${record.revokedAt}`]);
    record.revokedAt = now.toISOString();
    await writeArtifact(file, "grant", record);
    return record;
}

/**
 * The grant that waits for its audit to be started here, for the status.
 *
 * @returns {Promise<any | null>} The latest one for this commit and branch, or null.
 */
export async function waitingGrant({ root, config }, { home } = {}) {
    const dir = dirname(grantFile(root, "any", home));
    if (!existsSync(dir)) return null;
    const branch = currentBranch(root);
    const onBase = branch === baseBranch(root, config).name;
    const waiting = [];
    for (const name of readdirSync(dir)) {
        if (!name.endsWith(".json") || name.endsWith(".closed.json")) continue;
        try {
            const record = await readArtifact(join(dir, name), "grant", "the autonomy grant");
            const expected = onBase ? `refactor/${record.auditId}` : branch;
            if (
                !record.revokedAt &&
                record.branch === expected &&
                record.baseCommit === headCommit(root) &&
                !existsSync(join(root, artifactRoot(config), "audits", record.auditId))
            )
                waiting.push(record);
        } catch (error) {
            if (!(error instanceof Problems)) throw error;
        }
    }
    return waiting.sort((a, b) => a.grantedAt.localeCompare(b.grantedAt)).at(-1) ?? null;
}

/** Retires the grant when its audit closes; kept beside the others. */
export function retireGrant(context, { home } = {}) {
    const file = grantFile(context.root, context.audit.id, home);
    if (existsSync(file)) renameSync(file, file.replace(/\.json$/, ".closed.json"));
}
