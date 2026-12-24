/**
 * The rules an autonomous audit decides by. The decision agent judges; what code can check is
 * checked here, whatever the agent wrote: failing checks are never overruled, a change that
 * loses a test nobody replaces or leaves a doubt about a sensitive area is dropped, attempts
 * have a fixed maximum, and a work package is only approved with everything it depends on.
 * Pure rules over documents; `delegate.mjs` reads and records.
 */

import { existsSync } from "node:fs";
import { join } from "node:path";

import { canonicalJson, textHash } from "./hashing.mjs";
import { underPath } from "./paths.mjs";
import { conflictProblems } from "./consolidation.mjs";

/** How often a work package may fail (its checks or its verification) before it ends. */
export const MAX_FAILURES = 3;
/** What an overrule may be about. */
const SMALL = ["wording", "scope", "leftover"];
/** Words in a changed file's path that rule an overrule out. */
const SENSITIVE = new Set(
    (
        "auth authentication authenticate authorization authorisation authorize authorise rls " +
        "permission permissions policy policies role roles migration migrations privacy gdpr " +
        "consent allergen allergens dietary gluten"
    ).split(" ")
);

export const planDecisionFile = (audit) => `${audit.rel}/decisions/plan.decision.json`;
export const packageDecisionFile = (audit, id, failure) =>
    `${audit.rel}/decisions/${id}.${failure}.decision.json`;

/** @returns {number} How often the work package failed, in either way. */
export const failuresOf = (entry) =>
    (entry?.verificationFailures ?? 0) + (entry?.checkFailures ?? 0);

/** What a decision on the plan is bound to: the whole plan, the audit and the repository state. */
export const wholePlanHash = (context, plan) =>
    textHash(
        canonicalJson({
            auditId: context.audit.id,
            plan,
            baseCommit: context.state.repository.baseCommit,
            branch: context.state.repository.branch,
        })
    );

/**
 * Acceptance criteria that name a tracked file outside what the work package may change and
 * outside what the plan says it only reads: a verifier would fail them for good.
 *
 * @param {any} plan
 * @param {string[]} tracked
 * @returns {{ id: string, path: string }[]}
 */
export function criteriaOutsidePaths(plan, tracked) {
    const files = new Set(tracked);
    const found = new Map();
    for (const { id, paths, readOnlyPaths = [], acceptanceCriteria } of plan.workPackages) {
        const allowed = [...paths, ...readOnlyPaths];
        for (const [token] of acceptanceCriteria
            .join("\n")
            .matchAll(/[\w@.()[\]-]+(?:\/[\w@.()[\]-]+)+/g)) {
            const name = token.replace(/^[(.]+(?=\w)/, "").replace(/[).,]+$/, "");
            const ends = files.has(name)
                ? [name]
                : tracked.filter((file) => file.endsWith(`/${name}`));
            // A name that fits several files names none of them
            if (ends.length !== 1) continue;
            if (!allowed.some((prefix) => underPath(ends[0], prefix)))
                found.set(`${id}\n${ends[0]}`, { id, path: ends[0] });
        }
    }
    return [...found.values()];
}

/**
 * @param {any} plan
 * @param {any} document A valid plan decision.
 * @returns {{ problems: string[], initiatives: string[], leftOut: { id: string, reason: string, by: "agent" | "rule" }[] }}
 *   What is approved: the initiatives with a work package left, and what is left out of them
 *   and of the rest, the packages that depend on one left out included.
 */
export function judgePlanDecision(plan, document) {
    const problems = [];
    const once = (what, wanted, given) => {
        for (const id of wanted)
            if (given.filter((other) => other === id).length !== 1)
                problems.push(`${what} ${id} must be decided exactly once`);
        for (const id of new Set(given))
            if (!wanted.includes(id)) problems.push(`${what} ${id} is not in the plan`);
    };
    const { conflicts } = plan.consolidation;
    once(
        "work package",
        plan.workPackages.map(({ id }) => id),
        document.workPackages.map(({ id }) => id)
    );
    if (document.outcome === "decline") return { problems, initiatives: [], leftOut: [] };
    once(
        "conflict",
        conflicts.map(({ id }) => id),
        document.conflicts.map(({ id }) => id)
    );
    if (problems.length > 0) return { problems, initiatives: [], leftOut: [] };

    for (const item of document.workPackages) {
        const failed = ["withinPaths", "verifiable", "worthTheRisk"].filter((key) => !item[key]);
        if (item.decision === "approve" && failed.length > 0)
            problems.push(
                `work package ${item.id} is approved with ${failed.join(" and ")} false: leave it out`
            );
    }
    const chosen = new Map(document.conflicts.map((item) => [item.id, item.initiativeId]));
    const approved = new Set(
        document.workPackages.filter(({ decision }) => decision === "approve").map(({ id }) => id)
    );
    for (const { id, options } of conflicts) {
        const own = options.map(({ initiativeId }) => initiativeId).filter(Boolean);
        const choice = chosen.get(id);
        if (choice !== null && !own.includes(choice))
            problems.push(`conflict ${id}: ${choice} is not one of its options`);
        for (const wp of plan.workPackages)
            if (approved.has(wp.id) && own.includes(wp.initiativeId) && wp.initiativeId !== choice)
                problems.push(
                    `work package ${wp.id} carries out ${wp.initiativeId}, which is not the option chosen for conflict ${id}`
                );
    }
    const leftOut = document.workPackages
        .filter(({ decision }) => decision === "leave-out")
        .map(({ id, reason }) => ({ id, reason, by: "agent" }));
    let grew = true;
    while (grew) {
        grew = false;
        for (const { id, dependsOn } of plan.workPackages) {
            const cause = dependsOn.find((dependency) => !approved.has(dependency));
            if (!approved.has(id) || !cause) continue;
            approved.delete(id);
            leftOut.push({ id, reason: `depends on ${cause}, which is left out`, by: "rule" });
            grew = true;
        }
    }
    const initiatives = plan.initiatives
        .map(({ id }) => id)
        .filter((id) =>
            plan.workPackages.some((wp) => wp.initiativeId === id && approved.has(wp.id))
        );
    if (approved.size === 0)
        problems.push(
            "nothing is left approved (a work package needs those it depends on): decline the plan, or approve what is needed too"
        );
    else problems.push(...conflictProblems(plan, initiatives));
    return { problems, initiatives, leftOut };
}

const TEST_FILE = /(^|\/)(__tests__|tests?|specs?|e2e)\/|\.(test|spec)\.[^/]+$/i;
const TEST_CALL = /^(?:it|test|describe)(?:\.\w+)*\s*(?:\([^"'`]*\)\s*)?\(\s*(?:(["'`])(.*?)\1)?/;

/**
 * The tests a diff takes away: by title, and whole test files. A title that comes back
 * elsewhere in the diff was moved, not lost.
 *
 * @param {string} diff
 * @returns {string[]}
 */
export function removedTests(diff) {
    const gone = [];
    const back = [];
    let file = "";
    for (const line of diff.split("\n")) {
        const header = /^diff --git a\/(.*) b\//.exec(line);
        if (header) file = header[1];
        else if (/^deleted file mode/.test(line) && TEST_FILE.test(file)) gone.push(file);
        else if (/^[-+](?![-+]{2})/.test(line)) {
            const match = TEST_CALL.exec(line.slice(1).trim());
            if (match) (line[0] === "-" ? gone : back).push(match[2] ?? line.slice(1).trim());
        }
    }
    for (const title of back) {
        const index = gone.indexOf(title);
        if (index !== -1) gone.splice(index, 1);
    }
    return gone;
}

/** The files a diff changes. */
export const filesOf = (diff) => [
    ...new Set(
        [...diff.matchAll(/^(?:diff --git a\/.* b\/(.*)|untracked: (.*) \(sha256 .*)$/gm)].map(
            (match) => match[1] ?? match[2]
        )
    ),
];

/** The changed files whose path names a sensitive area. */
export const sensitiveFiles = (paths) =>
    paths.filter((path) =>
        path
            .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
            .toLowerCase()
            .split(/[^a-z]+/)
            .some((word) => SENSITIVE.has(word))
    );

/**
 * What a verification must say in an autonomous audit besides what its schema asks for.
 *
 * @param {string} root
 * @param {any} document
 * @param {string} diff
 * @returns {string[]}
 */
export function verificationProblems(root, document, diff) {
    const missing = ["regressions", "lostTests", "doubts"].filter((key) => !document[key]);
    if (missing.length > 0)
        return [`${missing.join(", ")} must be given (an empty list when there is nothing)`];
    const problems = [];
    const removed = removedTests(diff);
    if (removed.length > 0 && document.lostTests.length === 0)
        problems.push(
            `the diff removes tests (${removed.slice(0, 5).join("; ")}): name each in lostTests, with the test that keeps its guarantee or null`
        );
    for (const { test, survivor } of document.lostTests)
        if (survivor && !existsSync(join(root, survivor.path)))
            problems.push(`lostTests "${test}": ${survivor.path} does not exist`);
    if (document.outcome === "pass") {
        const against = [
            ...document.regressions,
            ...document.lostTests.filter(({ survivor }) => !survivor).map(({ test }) => test),
            ...document.doubts.map(({ area }) => area),
        ];
        if (against.length > 0)
            problems.push(
                "the outcome is pass although regressions, a lost test without a survivor or a doubt is named: it is a fail"
            );
    }
    return problems;
}

/**
 * @param {any} entry The state's record of a work package.
 * @param {any | null} verification Its last failed verification.
 * @param {{ workPackageId: string, reason: string }} [giveUp]
 * @returns {string | null} Why the work package is dropped whatever anybody judges, or null.
 */
export function mustDrop(entry, verification, giveUp) {
    if (giveUp && giveUp.workPackageId === entry?.id) return giveUp.reason;
    if (entry?.failedBy === "checks" && failuresOf(entry) >= MAX_FAILURES)
        return `the repository's checks still fail on it, and it failed ${failuresOf(entry)} times`;
    if (entry?.failedBy !== "verification" || !verification) return null;
    const lost = (verification.lostTests ?? []).filter(({ survivor }) => !survivor);
    if (lost.length > 0)
        return `it removes a test without a named surviving one: ${lost.map(({ test }) => test).join("; ")}`;
    const [doubt] = verification.doubts ?? [];
    return doubt ? `its verification leaves a doubt about ${doubt.area}: ${doubt.reason}` : null;
}

/**
 * @param {any} entry
 * @param {any | null} verification The failed verification of the change.
 * @param {string} diff The change.
 * @returns {string[]} What rules an overrule by delegation out.
 */
export function overruleBars(entry, verification, diff) {
    const bars = [];
    const ran = (entry?.checks ?? []).filter(({ exitCode }) => exitCode !== null);
    if (entry?.failedBy !== "verification") bars.push("a verifier did not fail it");
    if (ran.length === 0) bars.push("none of the project's checks ran on the change");
    if (ran.some(({ exitCode }) => exitCode !== 0)) bars.push("a check of the project fails");
    if (!verification) bars.push("its failed verification cannot be read");
    else {
        if (verification.outcome === "blocked") bars.push("the verifier could not judge it");
        if (!verification.regressions || !verification.lostTests || !verification.doubts)
            bars.push("the verifier did not say whether it breaks, loses or endangers anything");
        if (verification.regressions?.length > 0) bars.push("the verifier found a regression");
    }
    const sensitive = sensitiveFiles(filesOf(diff));
    if (sensitive.length > 0)
        bars.push(`it changes files of a sensitive area (${sensitive.slice(0, 3).join(", ")})`);
    return bars;
}

/**
 * @param {any} document A valid package decision.
 * @param {{ entry: any, verification: any, diff: string }} failed
 * @returns {string[]} Why it cannot be carried out.
 */
export function judgePackageDecision(document, { entry, verification, diff }) {
    if (document.outcome === "drop") return [];
    if (document.outcome === "retry")
        return [
            ...(failuresOf(entry) >= MAX_FAILURES
                ? [`it failed ${failuresOf(entry)} times, the maximum: overrule or drop`]
                : []),
            ...(document.fixWithinPaths ? [] : ["a retry needs fixWithinPaths true"]),
            ...(document.instructions ? [] : ["a retry needs instructions"]),
        ];
    return [
        ...overruleBars(entry, verification, diff),
        ...(SMALL.includes(document.kind)
            ? []
            : [`a failure of kind ${document.kind} is not one to overrule`]),
    ].map((bar) => `it cannot be overruled: ${bar}`);
}
