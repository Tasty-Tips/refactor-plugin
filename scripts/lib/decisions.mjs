/**
 * What the operator decides about approved work after the approval, by typing a command of
 * their own (D7's rule for the approval, applied to its two sequels):
 *
 *   /refactor:drop <work package> <reason>       give an approved work package up
 *   /refactor:overrule <work package> <reason>   commit the change a verifier failed
 *
 * The plugin's prompt hook records the decision beside the approval record, outside the
 * repository, where no tool writes; the CLI reads it and carries it out. A drop takes every
 * work package that depends on the dropped one with it. An overrule holds for exactly the
 * change the verifier failed (its diff hash): a revised change is verified again. Neither
 * widens what was approved: no path is added and no check is skipped. A decision belongs
 * to the approval it was made under (its fingerprint and its time): under another approval,
 * also one of an audit that was started again under the same id, it decides nothing.
 */

import { existsSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";

import { approvalProblems, recordFile } from "./approval.mjs";
import { headSubject, workingDiff } from "./git.mjs";
import { textHash } from "./hashing.mjs";
import { plain } from "./markdown.mjs";
import { Problems, readArtifact, saveState, writeArtifact } from "./project.mjs";

/** The whole prompt must be one of the two commands: an id, then the reason on the same line. */
export const DECISION_COMMAND =
    /^\/refactor:(drop|overrule)[ \t]+([A-Za-z0-9][A-Za-z0-9._-]{0,79})[ \t]+(\S[^\r\n]*?)[ \t\r\n]*$/;

const MAX_REASON = 500;
const STAGES_OF_WORK = ["implementation", "verification"];
/** In place of a work package's id at the approval gate: the plan as a whole. */
export const WHOLE_PLAN = "plan";

/**
 * @param {string} root
 * @param {string} auditId
 * @param {string} [home]
 * @returns {string} The record's path: beside the audit's approval record, in a folder of its own.
 */
export const decisionsFile = (root, auditId, home) =>
    join(dirname(recordFile(root, auditId, home)), "decisions", `${auditId}.json`);

/** The subject of the commit a verified work package gets. */
export const commitMessage = (audit, workPackage) =>
    `refactor: ${workPackage.title} (${audit.id} ${workPackage.id})`;

/** The whole message: the subject, and the text the implementer's request gave, if any. */
export const fullCommitMessage = (audit, workPackage, entry) =>
    commitMessage(audit, workPackage) + (entry?.commitBody ? `\n\n${entry.commitBody}` : "");

/**
 * The hash a change is judged, overruled and committed by: its diff and, when there is one,
 * the text of its commit message. Without such a text it is the hash of the diff alone.
 *
 * @param {string} diff
 * @param {string} [commitBody]
 */
export const changeHash = (diff, commitBody) =>
    textHash(commitBody ? `${diff}\0commit message\0${commitBody}` : diff);

/**
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string, record?: any }} [options] `record` is the audit's approval
 *   record, when the caller has read it already.
 * @returns {Promise<{ decisions: any[], problems: string[] }>} The operator's decisions under
 *   the audit's approval as it stands, oldest first; none when nothing was decided. A
 *   record that cannot be read decides nothing.
 */
export async function readDecisions(context, { home, record: given } = {}) {
    const file = decisionsFile(context.root, context.audit.id, home);
    if (!existsSync(file)) return { decisions: [], problems: [] };
    try {
        const record = await readArtifact(file, "decisions", "the operator's decisions");
        if (record.auditId !== context.audit.id)
            return {
                decisions: [],
                problems: ["the operator's decisions belong to another audit"],
            };
        const approval = given ?? (await approvalProblems(context, { home })).record;
        return {
            // What was decided under another approval (an earlier one, or one of an audit
            // that was given up and started again under the same id) is not a decision here
            decisions: record.decisions.filter(
                (decision) =>
                    approval &&
                    decision.approval === approval.fingerprint &&
                    decision.approvedAt === approval.approvedAt
            ),
            problems: [],
        };
    } catch (error) {
        if (!(error instanceof Problems)) throw error;
        return { decisions: [], problems: error.problems };
    }
}

/**
 * @param {any[]} workPackages The approved work packages.
 * @param {any[]} decisions
 * @param {any} [state] The audit's state. A work package that is verified is committed: a
 *   drop of it (typed while its commit was being made) gives nothing up.
 * @returns {Map<string, string>} Every work package that is given up, with the reason: the
 *   ones the operator dropped, and every one that depends on such a one.
 */
export function droppedPackages(workPackages, decisions, state = undefined) {
    const verified = new Set(
        (state?.workPackages ?? [])
            .filter(({ status }) => status === "verified")
            .map(({ id }) => id)
    );
    const dropped = new Map();
    for (const { kind, workPackageId, reason } of decisions) {
        if (
            kind === "drop" &&
            !verified.has(workPackageId) &&
            workPackages.some(({ id }) => id === workPackageId)
        )
            dropped.set(workPackageId, reason);
    }
    let grew = true;
    while (grew) {
        grew = false;
        for (const { id, dependsOn } of workPackages) {
            const cause = dependsOn.find((dependency) => dropped.has(dependency));
            if (cause && !dropped.has(id) && !verified.has(id)) {
                dropped.set(id, `depends on ${cause}, which the operator dropped`);
                grew = true;
            }
        }
    }
    return dropped;
}

/**
 * @param {any[]} decisions
 * @param {string} id A work package.
 * @param {string | undefined} diffHash The hash of a change of that work package.
 * @returns {any | undefined} The operator's overrule of the verifier for exactly that change.
 */
export const overruleFor = (decisions, id, diffHash) =>
    diffHash === undefined
        ? undefined
        : decisions.findLast(
              (decision) =>
                  decision.kind === "overrule" &&
                  decision.workPackageId === id &&
                  decision.diffHash === diffHash
          );

/**
 * Records one decision the operator typed.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {"drop" | "overrule"} kind
 * @param {string} id The work package.
 * @param {string} reason As typed.
 * @param {{ home?: string, sessionId?: string, now?: Date }} [options]
 * @returns {Promise<{ decision: any, dropped: string[] }>} The decision, and for a drop every
 *   work package it gives up.
 * @throws {Problems} When there is nothing of that kind to decide.
 */
export async function decide(
    context,
    kind,
    id,
    reason,
    { home, sessionId, now = new Date() } = {}
) {
    const { root, audit, state } = context;
    if (!audit) throw new Problems(["no audit is open in this repository"]);
    if (!STAGES_OF_WORK.includes(state.stage)) {
        throw new Problems([
            `the audit is at stage ${state.stage}: approved work is given up or overruled while it is being implemented and verified`,
        ]);
    }
    const said = plain(reason).trim();
    if (said.length < 3 || said.length > MAX_REASON)
        throw new Problems([`the reason is one line of 3 to ${MAX_REASON} characters`]);
    const approval = await approvalProblems(context, { home });
    if (approval.problems.length > 0) throw new Problems(approval.problems);
    const workPackage = approval.workPackages.find((wp) => wp.id === id);
    if (!workPackage) {
        throw new Problems([
            `${id} is not an approved work package (approved: ${approval.workPackages.map((wp) => wp.id).join(", ")})`,
        ]);
    }
    const { decisions, problems } = await readDecisions(context, {
        home,
        record: approval.record,
    });
    if (problems.length > 0) throw new Problems(problems);
    const entry = state.workPackages.find((item) => item.id === id);
    const decision = {
        kind,
        workPackageId: id,
        reason: said,
        at: now.toISOString(),
        approval: approval.record.fingerprint,
        approvedAt: approval.record.approvedAt,
    };
    if (kind === "drop") {
        if (entry?.status === "verified") {
            throw new Problems([
                `${id} is verified and committed (${entry.commit}): a commit is undone with git, by you`,
            ]);
        }
        // A run that died between the commit and the record of it: the commit is there
        if (
            state.activeWorkPackage === id &&
            headSubject(root) === commitMessage(audit, workPackage) &&
            workingDiff(root, workPackage.paths) === ""
        ) {
            throw new Problems([
                `${id} is committed already (its commit is the branch's last one): /refactor:audit records that; a commit is undone with git, by you`,
            ]);
        }
        if (droppedPackages(approval.workPackages, decisions, state).has(id))
            throw new Problems([`${id} is dropped already`]);
    } else {
        if (state.activeWorkPackage !== id || entry?.failedBy !== "verification") {
            throw new Problems([
                `${id} is not a work package whose change a verifier has just failed: there is nothing to overrule`,
            ]);
        }
        if (
            changeHash(workingDiff(root, workPackage.paths), entry.commitBody) !==
            entry.failedDiffHash
        ) {
            throw new Problems([
                `${id} was changed after its verifier failed it: the revised change is verified again, there is nothing to overrule`,
            ]);
        }
        decision.diffHash = entry.failedDiffHash;
    }
    if (sessionId) decision.sessionId = sessionId;
    const all = [...decisions, decision];
    await writeArtifact(decisionsFile(root, audit.id, home), "decisions", {
        schemaVersion: 1,
        auditId: audit.id,
        decisions: all,
    });
    const before = droppedPackages(approval.workPackages, decisions, state);
    return {
        decision,
        dropped: [...droppedPackages(approval.workPackages, all, state).keys()].filter(
            (dropped) => !before.has(dropped)
        ),
    };
}

/**
 * Records that the operator declined the plan as a whole (`/refactor:drop plan <reason>` at
 * the approval gate): nothing is approved, and the audit goes on to its close, where its
 * findings enter the backlog as validated and its folder is committed. It authorises nothing,
 * so it lives in the audit's state and not beside the approval records.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {string} reason As typed.
 * @param {{ home?: string, now?: Date }} [options]
 * @returns {Promise<{ reason: string, at: string }>}
 * @throws {Problems} When no plan is waiting, or it is approved already.
 */
export async function declinePlan(context, reason, { home, now = new Date() } = {}) {
    const { audit, state } = context;
    if (!audit) throw new Problems(["no audit is open in this repository"]);
    if (state.stage !== "approval") {
        throw new Problems([
            `the audit is at stage ${state.stage}: a plan is declined while it waits for approval`,
        ]);
    }
    if (state.declined) throw new Problems(["the plan is declined already"]);
    const said = plain(reason).trim();
    if (said.length < 3 || said.length > MAX_REASON)
        throw new Problems([`the reason is one line of 3 to ${MAX_REASON} characters`]);
    const approval = await approvalProblems(context, { home });
    if (approval.record && approval.problems.length === 0) {
        throw new Problems([
            `the plan is approved (digest ${approval.record.digest}): give its work packages up one by one once the audit is implementing them`,
        ]);
    }
    state.declined = { reason: said, at: now.toISOString() };
    await saveState(context);
    return state.declined;
}

/**
 * Retires the decisions with the approval when their audit closes; kept beside it.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string }} [options]
 */
export function retireDecisions(context, { home } = {}) {
    const file = decisionsFile(context.root, context.audit.id, home);
    if (existsSync(file)) renameSync(file, file.replace(/\.json$/, ".closed.json"));
}
