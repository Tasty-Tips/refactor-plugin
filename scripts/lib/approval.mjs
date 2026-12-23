/**
 * The approval record (D7): written only by the plugin's prompt hook when the operator types
 * `/refactor:approve <digest>`, kept outside the repository, and read by the gate before every
 * implementer edit. `approve` refuses unless the typed digest is the digest of the plan as it
 * stands; `approvalProblems` refuses unless the plan, the selection and the repository are
 * still what was approved. A stale, modified or mismatched plan authorises nothing.
 */

import { existsSync, renameSync } from "node:fs";
import { join } from "node:path";

import { changedPaths, currentBranch, diffNames, headCommit, isAncestor } from "./git.mjs";
import { textHash } from "./hashing.mjs";
import { realPath, underPath } from "./paths.mjs";
import { planFingerprint, selectionOf } from "./plan.mjs";
import { Problems, artifactRoot, readArtifact, stateDir, writeArtifact } from "./project.mjs";

/** The whole prompt must be this command: nothing before it, nothing but blanks after. */
export const APPROVE_COMMAND = /^\/refactor:approve[ \t]+([0-9a-f]{16})[ \t\r\n]*$/;

/**
 * @param {string} root
 * @param {string} auditId
 * @param {string} [home]
 * @returns {string} The record's path: per repository (by real path) and per audit.
 */
export const recordFile = (root, auditId, home) =>
    join(stateDir(home), "approvals", textHash(realPath(root)).slice(0, 16), `${auditId}.json`);

/**
 * @param {import("./project.mjs").AuditContext} context
 * @returns {Promise<any | null>} The plan, or null when the audit has none.
 */
export async function readPlan(context) {
    const file = join(context.audit.dir, "plan.json");
    if (!existsSync(file)) return null;
    return readArtifact(file, "plan", `${context.audit.rel}/plan.json`);
}

/** @param {string[]} paths @param {string[]} allowed @returns {string[]} Paths under none of `allowed`. */
export const outside = (paths, allowed) =>
    paths.filter((path) => !allowed.some((prefix) => underPath(path, prefix)));

/** @param {string[]} paths @returns {string} At most five of them. */
export const some = (paths) =>
    paths.slice(0, 5).join(", ") + (paths.length > 5 ? `, and ${paths.length - 5} more` : "");

/**
 * Records the operator's approval of the selection the audit put forward.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {string} digest As typed.
 * @param {{ home?: string, sessionId?: string, now?: Date }} [options]
 * @returns {Promise<any>} The record.
 * @throws {Problems} When there is nothing to approve or the digest is not the plan's.
 */
export async function approve(context, digest, { home, sessionId, now = new Date() } = {}) {
    const { root, audit, state, config } = context;
    if (!audit) throw new Problems(["no audit is open in this repository"]);
    if (state.stage !== "approval") {
        throw new Problems([
            `the audit is at stage ${state.stage}: no plan is waiting for approval`,
        ]);
    }
    if (state.declined)
        throw new Problems([
            "you declined this plan (/refactor:drop plan): the audit closes without it. Run a new audit to plan again",
        ]);
    if (!state.selection)
        throw new Problems([
            "no selection has been put forward yet (the digest command does that)",
        ]);
    const plan = await readPlan(context);
    if (!plan) throw new Problems(["the audit has no plan"]);

    const branch = currentBranch(root);
    const { baseCommit } = state.repository;
    const problems = [];
    if (branch !== state.repository.branch)
        problems.push(`the branch is ${branch}, the audit runs on ${state.repository.branch}`);
    if (!isAncestor(root, baseCommit))
        problems.push("the audit's base commit is no longer in this branch's history");
    else {
        const moved = outside(
            [...diffNames(root, baseCommit), ...changedPaths(root)],
            [artifactRoot(config)]
        );
        if (moved.length > 0)
            problems.push(`source changed since the audit's base commit: ${some(moved)}`);
    }
    if (problems.length > 0) throw new Problems(problems);

    const { initiatives } = state.selection;
    const fingerprint = planFingerprint({
        auditId: audit.id,
        plan,
        initiativeIds: initiatives,
        baseCommit,
        branch,
    });
    if (digest !== fingerprint.slice(0, 16) || digest !== state.selection.digest) {
        throw new Problems([
            "that digest is not the digest of the plan as it stands (the plan or the selection changed after it was shown): have the plan presented again",
        ]);
    }
    const record = {
        schemaVersion: 1,
        auditId: audit.id,
        digest,
        fingerprint,
        planVersion: plan.planVersion,
        selectedInitiatives: initiatives,
        workPackages: selectionOf(plan, initiatives).workPackages.map(({ id }) => id),
        baseCommit,
        headCommit: headCommit(root),
        branch,
        approvedAt: now.toISOString(),
        ...(sessionId ? { sessionId } : {}),
    };
    await writeArtifact(recordFile(root, audit.id, home), "approval", record);
    return record;
}

/**
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string }} [options]
 * @returns {Promise<{ problems: string[], record: any | null, plan: any | null, workPackages: any[] }>}
 *   `problems` is empty only when a record exists and the plan, the selection and the
 *   repository are still what it approved. `workPackages` are the approved ones, in order.
 */
export async function approvalProblems(context, { home } = {}) {
    const { root, audit, state, config } = context;
    const none = { record: null, plan: null, workPackages: [] };
    // A record left from before (an approval that stopped holding, an audit given up and
    // started again under the same id) approves nothing of a plan the operator declined
    if (state.declined) {
        return {
            ...none,
            problems: ["the operator declined the plan as a whole: nothing is approved"],
        };
    }
    const file = recordFile(root, audit.id, home);
    if (!existsSync(file)) {
        return {
            ...none,
            problems: [
                "no approval: the operator has not typed /refactor:approve <digest> for this audit",
            ],
        };
    }
    let record;
    let plan;
    try {
        record = await readArtifact(file, "approval", "the approval record");
        plan = await readPlan(context);
    } catch (error) {
        if (!(error instanceof Problems)) throw error;
        return { ...none, problems: error.problems };
    }
    if (!plan) return { ...none, record, problems: ["the plan is gone"] };

    const problems = [];
    let workPackages = [];
    if (record.auditId !== audit.id) problems.push("the approval record belongs to another audit");
    if (record.baseCommit !== state.repository.baseCommit)
        problems.push("the audit's base commit is not the approved one");
    try {
        const now = planFingerprint({
            auditId: audit.id,
            plan,
            initiativeIds: record.selectedInitiatives,
            baseCommit: record.baseCommit,
            branch: record.branch,
        });
        workPackages = selectionOf(plan, record.selectedInitiatives).workPackages;
        // The whole fingerprint, not the 16 characters the operator typed
        if (now !== record.fingerprint || !now.startsWith(record.digest)) {
            problems.push(
                `the plan changed after it was approved (approved ${record.digest}, the plan now gives ${now.slice(0, 16)})`
            );
        }
    } catch (error) {
        problems.push(`the plan changed after it was approved: ${error.message}`);
    }
    const branch = currentBranch(root);
    if (branch !== record.branch)
        problems.push(`the approval is for branch ${record.branch}, this is ${branch}`);
    if (!isAncestor(root, record.headCommit)) {
        problems.push("the commit the approval was given on is no longer in this branch's history");
    } else {
        const allowed = [artifactRoot(config), ...workPackages.flatMap(({ paths }) => paths)];
        const foreign = outside(diffNames(root, record.headCommit), allowed);
        if (foreign.length > 0) {
            problems.push(
                `commits since the approval changed files outside the approved work packages: ${some(foreign)}`
            );
        }
    }
    return { problems, record, plan, workPackages: problems.length === 0 ? workPackages : [] };
}

/**
 * Retires the approval when its audit closes: a closed audit's record authorises nothing,
 * whatever happens to the audit's files afterwards. The retired record is kept beside it.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string }} [options]
 */
export function retireApproval(context, { home } = {}) {
    const file = recordFile(context.root, context.audit.id, home);
    if (existsSync(file)) renameSync(file, file.replace(/\.json$/, ".closed.json"));
}
