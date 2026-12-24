/**
 * The plan's integrity rules and the digest the operator approves (D7). The digest is a hash
 * of exactly what an approval authorises: the selected initiatives, the work packages that
 * carry them out (paths, criteria, dependencies; their dependency closure must lie inside the
 * selection), what consolidation recorded (merges, conflicts and their options), what the
 * plan leaves out as it was shown (deferred findings, the initiatives not selected), the
 * plan version, the audit, and the repository state (base commit, branch). Change any of it and
 * the digest is another one. A selection that leaves out a work package a selected one
 * depends on, or holds two options of one conflict, has no digest.
 */

import { createHash } from "node:crypto";

import {
    conflictProblems,
    consolidationProblems,
    duplicates,
    mergedInto,
} from "./consolidation.mjs";
import { canonicalJson } from "./hashing.mjs";
import { underPath } from "./paths.mjs";

export { canonicalJson, duplicates };

/**
 * A report-only finding (a bug, a security or a performance problem) is refused wherever the
 * plan could carry it out: in an initiative and, by its own name, in a work package.
 *
 * @param {any} plan
 * @param {Map<string, { type: string, decision: string }>} findings Every reviewed finding.
 * @param {string} artifactRootRel
 * @returns {string[]} What is wrong with the plan; empty when it holds together.
 */
export function planProblems(plan, findings, artifactRootRel) {
    const problems = [];
    const initiativeIds = plan.initiatives.map(({ id }) => id);
    const packageIds = plan.workPackages.map(({ id }) => id);
    for (const id of duplicates(initiativeIds)) problems.push(`initiative ${id} occurs twice`);
    for (const id of duplicates(packageIds)) problems.push(`work package ${id} occurs twice`);

    const planned = new Set();
    for (const initiative of plan.initiatives) {
        for (const findingId of initiative.findingIds) {
            const finding = findings.get(findingId);
            planned.add(findingId);
            if (!finding)
                problems.push(`initiative ${initiative.id}: finding ${findingId} does not exist`);
            else if (finding.decision !== "accept") {
                problems.push(
                    `initiative ${initiative.id}: finding ${findingId} was not accepted in review (${finding.decision})`
                );
            } else if (finding.type !== "refactoring") {
                problems.push(
                    `initiative ${initiative.id}: finding ${findingId} is report-only and cannot be planned`
                );
            }
        }
        if (!plan.workPackages.some(({ initiativeId }) => initiativeId === initiative.id)) {
            problems.push(`initiative ${initiative.id} has no work package`);
        } else {
            const carried = new Set(
                plan.workPackages
                    .filter(({ initiativeId }) => initiativeId === initiative.id)
                    .flatMap(({ findingIds }) => findingIds)
            );
            for (const findingId of initiative.findingIds)
                if (!carried.has(findingId))
                    problems.push(
                        `initiative ${initiative.id}: finding ${findingId} is in none of its work packages`
                    );
        }
    }
    const deferred = new Set(plan.deferred.map(({ findingId }) => findingId));
    for (const findingId of deferred) {
        const finding = findings.get(findingId);
        if (!finding) problems.push(`deferred finding ${findingId} does not exist`);
        else if (finding.decision !== "accept")
            problems.push(
                `deferred finding ${findingId} was not accepted in review (${finding.decision})`
            );
        else if (finding.type !== "refactoring")
            problems.push(
                `deferred finding ${findingId} is report-only: the report lists it, the plan does not`
            );
        else if (planned.has(findingId))
            problems.push(`finding ${findingId} is both planned and deferred`);
    }
    // A finding merged into another one is planned or deferred through that one
    const away = mergedInto(plan);
    for (const [id, finding] of findings) {
        if (
            finding.decision === "accept" &&
            finding.type === "refactoring" &&
            !planned.has(id) &&
            !deferred.has(id) &&
            !away.has(id)
        ) {
            problems.push(`accepted finding ${id} is in no initiative and not deferred`);
        }
    }

    for (const workPackage of plan.workPackages) {
        if (!initiativeIds.includes(workPackage.initiativeId)) {
            problems.push(
                `work package ${workPackage.id}: initiative ${workPackage.initiativeId} does not exist`
            );
        }
        const own = plan.initiatives.find(({ id }) => id === workPackage.initiativeId)?.findingIds;
        for (const findingId of workPackage.findingIds) {
            const finding = findings.get(findingId);
            const where = `work package ${workPackage.id}: finding ${findingId}`;
            if (!finding) problems.push(`${where} does not exist`);
            else if (finding.decision !== "accept")
                problems.push(`${where} was not accepted in review (${finding.decision})`);
            else if (finding.type !== "refactoring")
                problems.push(`${where} is report-only and cannot be carried out`);
            else if (own && !own.includes(findingId))
                problems.push(`${where} is not one of initiative ${workPackage.initiativeId}`);
        }
        for (const dependency of workPackage.dependsOn) {
            if (!packageIds.includes(dependency)) {
                problems.push(
                    `work package ${workPackage.id}: depends on ${dependency}, which does not exist`
                );
            }
        }
        for (const path of workPackage.paths) {
            const problem = pathProblem(path, artifactRootRel);
            if (problem) problems.push(`work package ${workPackage.id}: ${path} ${problem}`);
        }
    }
    if (problems.length === 0 && executionOrder(plan.workPackages) === null) {
        problems.push("the work packages depend on each other in a cycle");
    }
    problems.push(...consolidationProblems(plan, findings));
    // An initiative that needs two options of one conflict can never be selected
    if (problems.length === 0) {
        for (const initiative of plan.initiatives) {
            const needed = new Set([initiative.id]);
            let grew = true;
            while (grew) {
                grew = false;
                for (const workPackage of plan.workPackages) {
                    if (!needed.has(workPackage.initiativeId)) continue;
                    for (const dependency of workPackage.dependsOn) {
                        const owner = plan.workPackages.find(
                            ({ id }) => id === dependency
                        )?.initiativeId;
                        if (owner && !needed.has(owner)) grew = needed.add(owner) && true;
                    }
                }
            }
            for (const problem of conflictProblems(plan, [...needed]))
                problems.push(
                    `initiative ${initiative.id} can never be selected, its work packages depend on both: ${problem}`
                );
        }
    }
    return problems;
}

/**
 * What an implementer must never be handed: the audit's own files, Claude Code's and git's
 * configuration, or a path wide enough to contain them. Compared without case, as the write
 * guard compares on a file system that ignores it.
 *
 * @param {string} path A work package path.
 * @param {string} artifactRootRel
 * @returns {string | null} Why the path is refused, or null.
 */
export function pathProblem(path, artifactRootRel) {
    // Brackets are plain characters: file-based routers name files like `[id].tsx`, and git
    // is started with literal pathspecs
    if (/^:|[*?]/.test(path)) return "is not a plain path (no globs, no pathspec magic)";
    const plain = path
        .toLowerCase()
        .replace(/^(\.\/)+/, "")
        .replace(/\/+$/, "");
    if (plain === "" || plain === ".") return "is the whole repository";
    const segments = plain.split("/");
    if (segments.includes(".git")) return "is not source the audit may change";
    for (const reserved of [artifactRootRel.toLowerCase(), ".claude"]) {
        if (underPath(plain, reserved) || underPath(reserved, plain)) {
            return underPath(plain, reserved)
                ? "is not source the audit may change"
                : `contains ${reserved}, which the audit may not change`;
        }
    }
    return null;
}

/**
 * @param {any[]} workPackages
 * @returns {any[] | null} The packages with every dependency before its dependant (document
 *   order otherwise), or null on a cycle or a dependency outside the list.
 */
export function executionOrder(workPackages) {
    const done = [];
    const remaining = [...workPackages];
    while (remaining.length > 0) {
        const index = remaining.findIndex((workPackage) =>
            workPackage.dependsOn.every((id) => done.some((other) => other.id === id))
        );
        if (index === -1) return null;
        done.push(...remaining.splice(index, 1));
    }
    return done;
}

/**
 * @param {any} plan
 * @param {string[]} initiativeIds The selection.
 * @param {string[]} [excluded] Work packages of those initiatives that are left out (only an
 *   approval by delegation leaves some out).
 * @returns {{ initiatives: any[], workPackages: any[], problems: string[] }} The selected
 *   initiatives and their work packages in execution order. `problems` is not empty when the
 *   selection is unknown, empty, leaves out a work package a selected one depends on, or
 *   holds more than one option of a conflict.
 */
export function selectionOf(plan, initiativeIds, excluded = []) {
    const problems = [];
    if (initiativeIds.length === 0) problems.push("no initiative is selected");
    for (const id of initiativeIds) {
        if (!plan.initiatives.some((initiative) => initiative.id === id))
            problems.push(`initiative ${id} is not in the plan`);
    }
    const initiatives = plan.initiatives.filter(({ id }) => initiativeIds.includes(id));
    const selected = plan.workPackages.filter(
        ({ id, initiativeId }) => initiativeIds.includes(initiativeId) && !excluded.includes(id)
    );
    for (const workPackage of selected) {
        for (const dependency of workPackage.dependsOn) {
            if (!selected.some(({ id }) => id === dependency)) {
                const owner = plan.workPackages.find(({ id }) => id === dependency)?.initiativeId;
                problems.push(
                    `work package ${workPackage.id} depends on ${dependency} (initiative ${owner ?? "unknown"}), which is not selected`
                );
            }
        }
    }
    problems.push(...conflictProblems(plan, initiativeIds));
    const workPackages = problems.length === 0 ? executionOrder(selected) : selected;
    if (workPackages === null)
        problems.push("the selected work packages depend on each other in a cycle");
    return { initiatives, workPackages: workPackages ?? selected, problems };
}

/**
 * @param {{ auditId: string, plan: any, initiativeIds: string[], baseCommit: string, branch: string, excluded?: string[] }} input
 * @returns {string} The SHA-256 of everything an approval binds, as 64 hex characters.
 * @throws {Error} When the selection does not hold together: there is nothing to approve.
 */
export function planFingerprint({
    auditId,
    plan,
    initiativeIds,
    baseCommit,
    branch,
    excluded = [],
}) {
    const { initiatives, workPackages, problems } = selectionOf(plan, initiativeIds, excluded);
    if (problems.length > 0)
        throw new Error(`[plan] no digest for an incoherent selection: ${problems.join("; ")}`);
    const byId = (a, b) => (a.id < b.id ? -1 : 1);
    const bound = {
        auditId,
        planVersion: plan.planVersion,
        baseCommit,
        branch,
        initiatives: [...initiatives].sort(byId),
        workPackages: [...workPackages].sort(byId),
        // What was merged and what is in conflict is part of what the operator was shown
        consolidation: plan.consolidation ?? null,
        // And so is what the plan leaves out: the findings it defers, and the initiatives
        // that were offered and not selected
        deferred: plan.deferred ?? [],
        notSelected: plan.initiatives
            .filter(({ id }) => !initiativeIds.includes(id))
            .map(({ id, title, recommended }) => ({ id, title, recommended }))
            .sort(byId),
        ...(excluded.length > 0 ? { excluded: [...excluded].sort() } : {}),
    };
    return createHash("sha256").update(canonicalJson(bound)).digest("hex");
}

/** The digest the operator types: the first 16 characters of the fingerprint. */
export const planDigest = (input) => planFingerprint(input).slice(0, 16);
