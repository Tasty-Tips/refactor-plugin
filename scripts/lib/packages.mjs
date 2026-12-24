/**
 * One approved work package at a time: `start` picks it, `check` carries out the
 * implementer's file request, proves the change stayed inside its paths and runs the
 * repository's checks, and `settle` settles it by the verifier's judgement of exactly the
 * diff that was checked: a pass is committed, anything else sends the package back to
 * implementation. Then nothing is committed, the record is set aside, and the change it
 * failed is not checked again until it has been revised, unless the operator overrules the
 * verifier for that very change. `drop` sets aside what the operator gave up.
 */

import { existsSync, lstatSync, readFileSync, renameSync } from "node:fs";
import { isAbsolute, join } from "node:path";

import { approvalProblems, outside, some } from "./approval.mjs";
import { discardLane, land, survey, takeLane } from "./ahead.mjs";
import { regressions, runChecks } from "./checks.mjs";
import {
    changeHash,
    commitMessage,
    droppedPackages,
    fullCommitMessage,
    overruleFor,
    readDecisions,
} from "./decisions.mjs";
import {
    changedPaths,
    commitPaths,
    headCommit,
    headSubject,
    restorePaths,
    unstage,
    workingDiff,
} from "./git.mjs";
import { grantOf } from "./grants.mjs";
import { ignoresCase, realPath, relativeInside, underPath } from "./paths.mjs";
import { FORMAT_SETTINGS, Problems, artifactRoot, saveState, writeText } from "./project.mjs";
import { readLog } from "./readlog.mjs";
import { applyRequest, loadRequest } from "./requests.mjs";
import {
    commonProblems,
    failedVerificationFile,
    loadVerification,
    moveTo,
    packageEntry,
    packageEvidence,
    runsHead,
    verificationFile,
} from "./stages.mjs";
import { workFile, writeWork } from "./work.mjs";

/** The approval with its packages, or a refusal when the approval does not hold. */
async function approved(context, home, ...stages) {
    if (!stages.includes(context.state.stage)) {
        throw new Problems([
            `the audit is at stage ${context.state.stage}; this command belongs to ${stages.join(" or ")}`,
        ]);
    }
    // The config names the commands `check` runs: it must be the one the audit started with
    const common = await commonProblems(context);
    if (common.length > 0) throw new Problems(common);
    const approval = await approvalProblems(context, { home });
    if (approval.problems.length > 0) throw new Problems(approval.problems);
    return approval;
}

/** The decisions since the approval, or a refusal when their record cannot be read. */
async function decided(context, home) {
    const { decisions, problems } = await readDecisions(context, { home });
    if (problems.length > 0) throw new Problems(problems);
    return decisions;
}

/** Who gave a work package up, for a refusal. */
const dropper = (dropped, id) =>
    dropped.delegated.has(id) ? "a delegated decision dropped" : "the operator dropped";

/**
 * Every path the implementer changed since the work package was picked up, by the read log:
 * its own edits (the plugin's hook logs them) and what the CLI deleted or moved on its
 * request. An earlier package's edit of the same file says nothing about this change.
 *
 * @returns {(path: string) => boolean}
 */
function implementerWrote(context, entry) {
    const fold = ignoresCase(context.root);
    const since = Date.parse(entry?.startedAt ?? "");
    const written = new Set(
        readLog(context.audit.dir)
            .filter(
                ({ role, event, at }) =>
                    role === "refactoring-implementer" &&
                    event === "write" &&
                    !(Date.parse(at ?? "") < since)
            )
            .map(({ path }) => (fold ? path.toLowerCase() : path))
    );
    return (path) => written.has(fold ? path.toLowerCase() : path);
}

function activePackage(context, workPackages) {
    const active = workPackages.find((wp) => wp.id === context.state.activeWorkPackage);
    if (!active) throw new Problems(["no approved work package is active"]);
    return { active, entry: packageEntry(context.state, active.id) };
}

/**
 * Makes the next approved work package the active one. Running it again changes nothing. One
 * that was implemented ahead comes first, and its files are copied into the working tree.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string, session?: string, now?: Date }} [options]
 * @returns {Promise<{ id: string, landed?: true, lost?: string }>} The active work package's
 *   id; `landed` when it was implemented ahead, `lost` why such a change was not taken over.
 */
export async function startPackage(context, { home, session, now = new Date() } = {}) {
    const { workPackages } = await approved(context, home, "implementation");
    const { state } = context;
    const landed = async () => {
        const { active, entry } = activePackage(context, workPackages);
        if (!entry.landing) return { id: active.id };
        const lost = await land(context, active, entry);
        return { id: active.id, ...(lost ? { lost } : { landed: true }) };
    };
    if (state.activeWorkPackage) return landed();
    const status = (id) => packageEntry(state, id)?.status;
    const verified = (id) => status(id) === "verified";
    const dropped = droppedPackages(workPackages, await decided(context, home), state);
    const unrecorded = [...dropped.keys()].filter((id) => status(id) !== "dropped");
    if (unrecorded.length > 0) {
        throw new Problems([
            `${dropper(dropped, unrecorded[0])} ${unrecorded.join(", ")}: set that aside first (package drop)`,
        ]);
    }
    // A work package starts from a tree that holds no change: whatever is in its paths
    // afterwards is then its own, to be checked, committed or, when it is dropped, undone
    const dirty = outside(changedPaths(context.root), [artifactRoot(context.config)]);
    if (dirty.length > 0) {
        throw new Problems([
            `the working tree holds changes no work package made (${some(dirty)}): commit them on another branch or revert them before the next work package starts`,
        ]);
    }
    if (await takeLane(context, { home, session, now })) return landed();
    const lanes = await survey(context, { home, session, now });
    if (lanes && !lanes.here && lanes.lanes.length + lanes.open.length > 0)
        throw new Problems([
            "every work package that can be begun is implemented ahead, and none has finished",
        ]);
    const next =
        lanes?.here ??
        workPackages.find(
            (wp) => !verified(wp.id) && !dropped.has(wp.id) && wp.dependsOn.every(verified)
        );
    if (!next) throw new Problems(["every approved work package is verified or dropped"]);
    state.workPackages.push({ id: next.id, status: "active", startedAt: now.toISOString() });
    state.activeWorkPackage = next.id;
    await saveState(context);
    return { id: next.id };
}

/**
 * Checks the active work package's change: the implementer's file request is carried out,
 * the change lies inside the package's paths, every changed file has a recorded edit, and no
 * check that passed at the baseline fails. Writes the diff and the check output as evidence
 * for the verifier. The diff of record is the one after the checks: a check may reformat
 * what the package changed (a formatter that writes), and nothing else.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string, withServices?: boolean }} [options]
 * @returns {Promise<{ id: string, diffHash: string, files: string[], criteria: string[] }>}
 *   `files` is what the file request did, one line each.
 */
export async function checkPackage(context, { home, withServices } = {}) {
    const { root, audit, state, config } = context;
    const { workPackages, record } = await approved(context, home, "implementation");
    const { active, entry } = activePackage(context, workPackages);
    const decisions = await decided(context, home);
    const autonomous = (await grantOf(context, { home })).holds;
    const dropped = droppedPackages([active], decisions, state);
    if (dropped.has(active.id)) {
        throw new Problems([
            `${dropper(dropped, active.id)} ${active.id}: set that aside first (package drop)`,
        ]);
    }
    const sourceChanges = () => outside(changedPaths(root), [artifactRoot(config)]);
    const strayIn = (paths) => {
        const stray = outside(paths, active.paths);
        if (stray.length > 0)
            throw new Problems([`changes outside work package ${active.id}: ${some(stray)}`]);
    };
    // Before anything is deleted or moved: a tree that already holds a stray change, or a
    // change nobody's hook saw the implementer make, is not one to change further. (A
    // request would otherwise put the implementer's name on someone else's edit.) Only what
    // a run that died had begun to delete or move may be there without its log line
    const wrote = () => implementerWrote(context, entry);
    const unlogged = (paths) => {
        const logged = wrote();
        const missing = paths.filter((path) => !logged(path));
        if (missing.length > 0) {
            throw new Problems([
                `work package ${active.id}: changed without a recorded edit by the implementer: ${some(missing)}. Either the plugin's hooks were off while the implementer worked (then nothing it did is on record: start the session with the plugin enabled and have the work package implemented again), or something other than the implementer changed the file (undo that change)`,
            ]);
        }
    };
    const before = sourceChanges();
    strayIn(before);
    const request = await loadRequest(context, active, readLog(audit.dir));
    if (request.problems.length > 0) throw new Problems(request.problems);
    const begun = new Set(
        request.resumed ? request.operations.flatMap(({ path, to }) => [path, to]) : []
    );
    unlogged(before.filter((path) => !begun.has(path)));
    const files = await applyRequest(context, active, entry, readLog(audit.dir));
    if (files.length > 0) await saveState(context);
    const changed = sourceChanges();
    strayIn(changed);
    if (changed.length === 0)
        throw new Problems([`work package ${active.id}: nothing has changed inside its paths`]);
    unlogged(changed);

    // A change a verifier failed is judged: it comes back revised, unless the operator
    // overruled the verifier for exactly this change. A change the checks failed may be
    // checked again as it is, since the cause can lie outside it (an environment the
    // operator has put right since).
    const refuseFailed = (hash) => {
        if (
            hash === entry.failedDiffHash &&
            entry.failedBy !== "checks" &&
            !overruleFor(decisions, active.id, hash)
        ) {
            throw new Problems([
                `work package ${active.id}: this is the change the verification failed; it has to be revised before it is checked again`,
            ]);
        }
    };
    refuseFailed(changeHash(workingDiff(root, active.paths), entry.commitBody));
    let { results, output, whole } = runChecks(root, config, ["impacted"], { withServices });
    // Nobody is there to tell a check that stumbled from one that fails: it is run once more,
    // and both runs are on record for the verifier
    if (autonomous && regressions(state.baseline, results).length > 0) {
        const again = runChecks(root, config, ["impacted"], { withServices });
        results = again.results;
        whole = `First run:\n\n${whole}\nSecond run:\n\n${again.whole}`;
        output = `First run: a check failed.\n\n${output}\nSecond run of the same checks on the same change:\n\n${again.output}`;
    }
    // A check that writes (a formatter) may have reformatted what the package changed: that
    // is part of the change, and the verifier judges it. Anything else it wrote is nobody's
    const after = sourceChanges();
    const rewritten = after.filter((path) => !changed.includes(path));
    if (rewritten.length > 0) {
        throw new Problems([
            `the checks changed files the work package had not changed (${some(rewritten)}): a check may reformat what the work package changed and nothing else. Undo those changes; a check command should write only what git ignores`,
        ]);
    }
    const diff = workingDiff(root, active.paths);
    // What a check made of the change is the change: one it undid is none, and one it
    // turned back into what a verifier failed is still that
    if (diff === "") {
        throw new Problems([
            `work package ${active.id}: after the checks nothing is left of the change (a check that rewrites files undid it)`,
        ]);
    }
    refuseFailed(changeHash(diff, entry.commitBody));
    if (results.some(({ exitCode }) => exitCode)) {
        const file = `${active.id}.checks.txt`;
        writeWork(audit, file, whole);
        output = `The whole output, when what is below does not say enough: ${workFile(audit, file)}\n\n${output}`;
    }
    for (const [kind, text] of [
        ["diff", diff],
        [
            "commit.txt",
            `${fullCommitMessage(audit, active, entry, { record, overrule: overruleFor(decisions, active.id, changeHash(diff, entry.commitBody)) })}\n`,
        ],
        ["checks.txt", output || "(the project config names no impacted checks)\n"],
    ]) {
        const file = join(root, packageEvidence(audit, active.id, kind));
        writeText(file, text);
    }
    entry.checks = results;
    const regressed = regressions(state.baseline, results);
    if (regressed.length > 0) {
        entry.status = "active";
        delete entry.diffHash;
        // Remembered, so the implementer is sent back to it instead of the check running again
        entry.failedDiffHash = changeHash(diff, entry.commitBody);
        entry.failedBy = "checks";
        if (autonomous) entry.checkFailures = (entry.checkFailures ?? 0) + 1;
        await saveState(context);
        throw new Problems(regressed);
    }
    entry.status = "implemented";
    entry.diffHash = changeHash(diff, entry.commitBody);
    // An overruled change keeps the mark of the failed verification until it is settled
    if (!overruleFor(decisions, active.id, entry.diffHash)) {
        delete entry.failedDiffHash;
        delete entry.failedBy;
    }
    await saveState(context);
    return {
        id: active.id,
        diffHash: entry.diffHash,
        files,
        criteria: active.acceptanceCriteria,
    };
}

const MAX_RUNS = 40_000;

/**
 * Keeps the output of a run the orchestrator did itself (a suite that needs a database, say)
 * as evidence for the verifier. The CLI runs nothing here and says so in the file. The record
 * holds for the change as it was checked: a revised one needs a new run. Several records of
 * one change follow each other.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {string | undefined} source The saved output, as an absolute path: a .txt or .log
 *   file outside the repository.
 * @param {{ home?: string, now?: Date }} [options]
 * @returns {Promise<{ id: string, file: string }>}
 */
export async function recordRun(context, source, { home, now = new Date() } = {}) {
    const { root, audit } = context;
    const { workPackages } = await approved(context, home, "implementation", "verification");
    const { active, entry } = activePackage(context, workPackages);
    if (entry.status !== "implemented")
        throw new Problems([
            `work package ${active.id} has not passed its check: a run is recorded for the change that was checked`,
        ]);
    if (changeHash(workingDiff(root, active.paths), entry.commitBody) !== entry.diffHash)
        throw new Problems([
            `work package ${active.id} changed after it was checked: check it again`,
        ]);
    if (!source || !isAbsolute(source) || !/\.(txt|log)$/.test(source))
        throw new Problems([
            "name the saved output of the run: an absolute path to a .txt or .log file",
        ]);
    if (relativeInside(realPath(root), realPath(source), true) !== null)
        throw new Problems([`${source} lies inside the repository: save the output outside it`]);
    let stat;
    try {
        stat = lstatSync(source);
    } catch {
        throw new Problems([`${source} does not exist`]);
    }
    if (!stat.isFile()) throw new Problems([`${source} is not a regular file`]);
    const said = readFileSync(source, "utf8").trim();
    if (said === "") throw new Problems([`${source} is empty`]);
    const file = packageEvidence(audit, active.id, "runs.txt");
    const head = runsHead(entry.diffHash);
    const earlier = existsSync(join(root, file)) ? readFileSync(join(root, file), "utf8") : "";
    writeText(
        join(root, file),
        `${earlier.startsWith(head) ? earlier : head}\n--- recorded ${now.toISOString()}\n${said.length > MAX_RUNS ? `(the last ${MAX_RUNS} characters)\n${said.slice(-MAX_RUNS)}` : said}\n`
    );
    return { id: active.id, file };
}

/**
 * Settles the active work package by its verification of the diff that was checked: a pass
 * is committed, a fail or a blocked sends the package back to implementation. A change the
 * operator overruled its verifier for is committed with the operator's reason on record.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string, now?: Date }} [options]
 * @returns {Promise<{ id: string, commit?: string, overruled?: string, delegated?: boolean, sentBack?: string }>}
 *   `commit` on a pass; `sentBack` says why nothing was committed and the work package is
 *   back in implementation, which is this command done, not refused.
 * @throws {Problems} When the verification is missing or invalid, or the change is not the
 *   one that was checked.
 */
export async function settlePackage(context, { home, now = new Date() } = {}) {
    const { root, audit, state, config } = context;
    const { workPackages, record } = await approved(context, home, "verification");
    const { active, entry } = activePackage(context, workPackages);
    if (entry.status !== "implemented")
        throw new Problems([`work package ${active.id} has not passed its check`]);
    const decisions = await decided(context, home);
    const dropped = droppedPackages([active], decisions, state);
    if (dropped.has(active.id)) {
        throw new Problems([
            `${dropper(dropped, active.id)} ${active.id}: set that aside first (package drop)`,
        ]);
    }
    const message = commitMessage(audit, active);
    // What a commit that failed or a run that died left staged is taken out of the index:
    // the change is judged, and committed, from the working tree
    unstage(root, active.paths);
    const overrule = overruleFor(decisions, active.id, entry.diffHash);
    const finish = async (commit) => {
        entry.status = "verified";
        entry.commit = commit;
        delete entry.failedDiffHash;
        delete entry.failedBy;
        if (overrule)
            entry.overruled = {
                reason: overrule.reason,
                at: overrule.at,
                ...(overrule.delegated ? { delegated: true } : {}),
            };
        state.activeWorkPackage = null;
        await saveState(context);
        return {
            id: active.id,
            commit,
            ...(overrule
                ? { overruled: overrule.reason, delegated: Boolean(overrule.delegated) }
                : {}),
        };
    };
    // A run that died between the commit and this record of it: the commit is HEAD and
    // nothing of the package is left in the working tree
    if (
        headSubject(root) === message &&
        outside(changedPaths(root), [artifactRoot(config)]).length === 0
    ) {
        return finish(headCommit(root));
    }
    if (changeHash(workingDiff(root, active.paths), entry.commitBody) !== entry.diffHash) {
        throw new Problems([
            `work package ${active.id} changed after it was checked: check it again`,
        ]);
    }
    if (!overrule) {
        const { document, problems } = await loadVerification(
            context,
            active,
            entry,
            readLog(audit.dir),
            { autonomous: (await grantOf(context, { home })).holds }
        );
        if (problems.length > 0) throw new Problems(problems);
        const unmet = document.criteria.filter(({ met }) => !met).map(({ criterion }) => criterion);
        if (document.outcome !== "pass" || unmet.length > 0) {
            entry.status = "active";
            entry.verificationFailures = (entry.verificationFailures ?? 0) + 1;
            entry.failedDiffHash = entry.diffHash;
            entry.failedBy = "verification";
            delete entry.diffHash;
            moveTo(context, "implementation", now);
            // The state first: a run that dies here leaves a record for a diff that is no
            // longer the checked one, which the next verification replaces
            await saveState(context);
            // Set aside, so the next verification is a new judgement of a revised change
            renameSync(
                join(root, verificationFile(audit, active.id)),
                join(root, failedVerificationFile(audit, active.id, entry.verificationFailures))
            );
            return {
                id: active.id,
                sentBack: `verification of ${active.id} is ${document.outcome}${unmet.length > 0 ? ` (not met: ${unmet.join("; ")})` : ""}: nothing is committed, the work package is back in implementation`,
            };
        }
    }
    const paths = changedPaths(root).filter(
        (path) =>
            underPath(path, audit.rel) ||
            path === `${artifactRoot(config)}/${FORMAT_SETTINGS}` ||
            active.paths.some((prefix) => underPath(path, prefix))
    );
    return finish(
        commitPaths(root, paths, fullCommitMessage(audit, active, entry, { record, overrule }))
    );
}

/**
 * Sets aside every work package the operator dropped, and every one that depends on such a
 * one. The active one's change is kept as a diff in the audit's evidence and taken out of
 * the working tree; nothing that was committed is touched. Running it again changes nothing.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string, now?: Date }} [options]
 * @returns {Promise<{ id: string, reason: string, undone: string[], left: string[], kept?: string }[]>}
 *   What was set aside in this run: `undone` are the implementer's changes that were taken
 *   back (kept as the diff `kept`), `left` the changed files under the paths that are not
 *   the implementer's and were not touched.
 */
export async function dropPackages(context, { home, now = new Date() } = {}) {
    const { root, audit, state } = context;
    const { workPackages } = await approved(context, home, "implementation", "verification");
    const dropped = droppedPackages(workPackages, await decided(context, home), state);
    const done = [];
    for (const [id, reason] of dropped) {
        const entry = packageEntry(state, id);
        // A verified one cannot be dropped (the hook refuses), and a dependant of a dropped
        // one cannot have been verified before it
        if (entry?.status === "dropped" || entry?.status === "verified") continue;
        const record = {
            reason,
            at: now.toISOString(),
            ...(dropped.delegated.has(id) ? { delegated: true } : {}),
        };
        let undone = [];
        let left = [];
        let kept;
        if (state.activeWorkPackage === id) {
            const { paths } = workPackages.find((wp) => wp.id === id);
            // Only what the implementer changed is the work package's to undo. A file that
            // something else changed under its paths is left as it is, and named
            const mine = implementerWrote(context, entry);
            const changed = changedPaths(root).filter((path) =>
                paths.some((prefix) => underPath(path, prefix))
            );
            left = changed.filter((path) => !mine(path));
            const own = changed.filter(mine);
            // Kept, with the content of binary files, so that giving the work up loses
            // nothing the operator may still want. Never over an earlier one: a run that
            // died half way has kept the whole change already
            const diff = own.length > 0 ? workingDiff(root, own, { binary: true }) : "";
            if (diff) {
                let name = "dropped.diff";
                for (let n = 2; existsSync(join(root, packageEvidence(audit, id, name))); n += 1)
                    name = `dropped-${n}.diff`;
                writeText(join(root, packageEvidence(audit, id, name)), diff);
                kept = packageEvidence(audit, id, name);
            }
            unstage(root, paths);
            undone = restorePaths(root, paths, mine);
            for (const key of ["diffHash", "failedDiffHash", "failedBy"]) delete entry[key];
            entry.status = "dropped";
            entry.dropped = record;
            state.activeWorkPackage = null;
            if (state.stage === "verification") moveTo(context, "implementation", now);
        } else {
            discardLane(context, id);
            state.workPackages.push({ id, status: "dropped", dropped: record });
        }
        // After each one: a run that dies leaves a state that fits the working tree
        await saveState(context);
        done.push({ id, reason, undone, left, kept });
    }
    return done;
}
