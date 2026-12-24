/**
 * What a stage change leaves behind besides the state: the derived coverage when discovery
 * ends, the summary at every stage, and the close (the backlog, the last summary and one
 * commit of the audit's folder). All of it is generated from the audit's JSON artifacts, so
 * writing it again gives the same files.
 */

import { join } from "node:path";

import { approvalProblems, retireApproval } from "./approval.mjs";
import { backlogPath, foldAudit, readBacklog, writeBacklog } from "./backlog.mjs";
import { coverageDocument, reconcile } from "./coverage.mjs";
import { retireDecisions } from "./decisions.mjs";
import { retireGrant } from "./grants.mjs";
import { changedPaths, commitPaths, trackedFiles } from "./git.mjs";
import { underPath } from "./paths.mjs";
import {
    FORMAT_SETTINGS,
    Problems,
    artifactRoot,
    saveState,
    writeArtifact,
    writeText,
} from "./project.mjs";
import { buildMarkdown } from "./report.mjs";
import { advance, documents, inspect, moveTo } from "./stages.mjs";

/**
 * Derives the audit's file-level coverage and writes it as `coverage.json`.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @returns {Promise<{ result: import("./coverage.mjs").Reconciliation, inventory: any }>}
 * @throws {Problems} When the audit has no valid inventory and assignments yet.
 */
export async function writeCoverage(context) {
    const { inventory, assignments, catalogue, findings, log } = await documents(context);
    if (!inventory || !assignments)
        throw new Problems(["the audit has no valid inventory and assignments yet"]);
    const result = reconcile(inventory, assignments.assignments, catalogue, findings, log);
    await writeArtifact(
        join(context.audit.dir, "coverage.json"),
        "coverage",
        coverageDocument(context.audit, inventory, result)
    );
    return { result, inventory };
}

/**
 * Writes `summary.md`: where the audit stands, for a person to read.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string }} [options]
 */
export async function writeSummary(context, options) {
    const { record } = await approvalProblems(context, options);
    writeText(join(context.audit.dir, "summary.md"), await buildMarkdown(context, record));
}

/**
 * Closes the audit: its findings go into the backlog, the state moves to `closed`, and the
 * audit's folder and the backlog are committed. A commit that fails (the repository's own
 * hooks run) takes the audit back to `close`, so nothing is recorded as closed that is not
 * in the history.
 */
async function closeAudit(context, { home, now = new Date() } = {}) {
    const { root, config, audit, state } = context;
    const { problems } = await inspect(context, { home });
    if (problems.length > 0) throw new Problems(problems);
    const { findings, reviewed, plan } = await documents(context);
    const { record } = await approvalProblems(context, { home });
    const backlog = foldAudit(await readBacklog(context), {
        auditId: audit.id,
        findings: [...findings.values()].flatMap((document) => document.findings),
        reviewed,
        plan,
        record,
        state,
        tracked: new Set(trackedFiles(root)),
    });
    await writeBacklog(context, backlog);
    moveTo(context, "closed", now);
    await saveState(context);
    await writeSummary(context, { home });
    // This audit's folder, the backlog and the format settings: nothing else under the
    // artifact root is the audit's to commit
    const backlogRel = backlogPath(config);
    const own = [
        audit.rel,
        backlogRel,
        backlogRel.replace(/\.json$/, ".md"),
        `${artifactRoot(config)}/${FORMAT_SETTINGS}`,
    ];
    const paths = changedPaths(root).filter((path) => own.some((rel) => underPath(path, rel)));
    try {
        if (paths.length > 0)
            commitPaths(
                root,
                paths,
                `refactor: close audit ${audit.id}${(state.delegated ?? []).length > 0 ? "\n\nAn autonomous audit: its decisions were made by delegation, not by a\nperson. The report lists each one with its reason." : ""}`
            );
    } catch (error) {
        state.history.pop();
        state.stage = "close";
        await saveState(context);
        await writeSummary(context, { home });
        throw new Problems([
            `the audit's folder could not be committed (${String(error.message).split("\n")[0]}): the audit stays at close. Put right what the commit refused, then advance again`,
        ]);
    }
    // A closed audit's approval authorises nothing more
    retireApproval(context, { home });
    retireDecisions(context, { home });
    retireGrant(context, { home });
    return { from: "close", to: "closed", committed: paths.length > 0 };
}

/**
 * Moves the audit to its next stage when the current one's gate holds, and writes what the
 * change leaves behind.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string, now?: Date }} [options]
 * @returns {Promise<{ from: string, to: string, committed?: boolean }>}
 * @throws {Problems} When the gate is blocked.
 */
export async function advanceAudit(context, options = {}) {
    if (context.state.stage === "close") return closeAudit(context, options);
    const moved = await advance(context, options);
    if (moved.from === "discovery") await writeCoverage(context);
    await writeSummary(context, options);
    return moved;
}
