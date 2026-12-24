/**
 * What an audit state must be to be believed, apart from its schema: sealed by the CLI that
 * wrote it, and consistent with itself. The seal is a hash of the document's content, so a
 * state changed by hand or by another program is refused. It is not a signature: a program
 * that sets out to forge a state can compute it. The rules are those every command leaves
 * the state in, also when a run is killed between two of them.
 */

import { canonicalJson, textHash } from "./hashing.mjs";

/** The stages of an audit, in order. An audit is at the stage it is working on. */
export const STAGES = [
    "preflight",
    "reconnaissance",
    "discovery",
    "review",
    "consolidation",
    "approval",
    "implementation",
    "verification",
    "close",
    "closed",
];

/** Every stage change the state machine makes. */
const TRANSITIONS = {
    preflight: ["reconnaissance"],
    reconnaissance: ["discovery"],
    // Straight to the close in an analysis, which is discovery only
    discovery: ["review", "close"],
    review: ["consolidation"],
    consolidation: ["approval"],
    // Straight to the close when nothing was planned
    approval: ["implementation", "close"],
    // Straight to the close when the operator dropped what was left
    implementation: ["verification", "close"],
    // Back for the next work package, or for one a verifier failed
    verification: ["implementation", "close"],
    close: ["closed"],
    closed: [],
};

/**
 * @param {any} state
 * @returns {string} The seal its content calls for.
 */
export function sealOf(state) {
    const content = { ...state };
    delete content.seal;
    return textHash(canonicalJson(content));
}

const at = (stage) => STAGES.indexOf(stage);

/**
 * @param {any} state A state document its schema accepts.
 * @returns {string[]} Where it contradicts itself; empty when it holds together.
 */
export function stateProblems(state) {
    const problems = [];
    if (state.seal !== sealOf(state)) {
        // Nothing else is worth saying about a document whose author is unknown
        return [
            "its seal does not match its content: the file was changed by something other than the plugin's CLI (restore it from git, or remove the audit's folder and start again)",
        ];
    }
    const { history, stage, workPackages, activeWorkPackage } = state;
    let reached = "preflight";
    for (const [index, step] of history.entries()) {
        if (step.from !== reached || !TRANSITIONS[step.from].includes(step.to)) {
            problems.push(
                `history entry ${index + 1} (${step.from} → ${step.to}) does not follow from ${reached}`
            );
            break;
        }
        reached = step.to;
    }
    if (problems.length === 0 && reached !== stage)
        problems.push(`the stage is ${stage}, but the history ends at ${reached}`);
    // An analysis ends after discovery, and only an analysis does
    const skipped = history.some((step) => step.from === "discovery" && step.to === "close");
    const reviewed = history.some((step) => step.from === "discovery" && step.to === "review");
    if (skipped && !state.analysis)
        problems.push("the history goes from discovery to the close, which only an analysis does");
    if (reviewed && state.analysis)
        problems.push("the history of an analysis goes on to the review");

    const ids = workPackages.map(({ id }) => id);
    for (const id of new Set(ids.filter((id, index) => ids.indexOf(id) !== index)))
        problems.push(`work package ${id} is recorded twice`);
    const unfinished = workPackages.filter(
        ({ status }) => status !== "verified" && status !== "dropped"
    );
    if (activeWorkPackage === null && unfinished.length > 0) {
        problems.push(
            `work package ${unfinished[0].id} is ${unfinished[0].status}, but no work package is active`
        );
    }
    if (activeWorkPackage !== null) {
        if (!unfinished.some(({ id }) => id === activeWorkPackage))
            problems.push(`the active work package ${activeWorkPackage} has no open record`);
        if (unfinished.length > 1)
            problems.push(
                `more than one work package is open: ${unfinished.map(({ id }) => id).join(", ")}`
            );
    }
    for (const entry of workPackages) {
        if (entry.status === "implemented" && !entry.diffHash)
            problems.push(`work package ${entry.id} is implemented without a checked diff`);
        if (entry.status === "verified" && !entry.commit)
            problems.push(`work package ${entry.id} is verified without a commit`);
        if ((entry.status === "dropped") !== (entry.dropped !== undefined))
            problems.push(`work package ${entry.id}: dropped and the reason for it go together`);
        if (entry.status === "dropped" && entry.commit)
            problems.push(`work package ${entry.id} is dropped and has a commit`);
        if (entry.overruled && entry.status !== "verified")
            problems.push(`work package ${entry.id} is overruled without being committed`);
        if ((entry.failedDiffHash === undefined) !== (entry.failedBy === undefined))
            problems.push(
                `work package ${entry.id}: a failed change and what failed it go together`
            );
    }
    const ahead = (state.ahead ?? []).map(({ id }) => id);
    for (const id of ahead)
        if (ids.includes(id) || ahead.indexOf(id) !== ahead.lastIndexOf(id))
            problems.push(`work package ${id} is implemented ahead and recorded elsewhere as well`);
    if (ahead.length > 0 && !["implementation", "verification"].includes(stage))
        problems.push(`work packages are implemented ahead at stage ${stage}`);
    if (at(stage) < at("implementation") && workPackages.length > 0)
        problems.push(`work packages are recorded at stage ${stage}, before any was approved`);
    if (at(stage) < at("approval") && state.selection)
        problems.push(`a selection is recorded at stage ${stage}, before there is a plan`);
    if (state.declined && at(stage) < at("approval"))
        problems.push(`a declined plan is recorded at stage ${stage}, before there is a plan`);
    if (state.declined && workPackages.length > 0)
        problems.push("the plan is recorded as declined, and work packages as started");
    if (at(stage) < at("close") && state.closing)
        problems.push(`closing checks are recorded at stage ${stage}`);
    if (at(stage) >= at("close") && activeWorkPackage !== null)
        problems.push(`work package ${activeWorkPackage} is still active at stage ${stage}`);
    if (
        stage === "verification" &&
        activeWorkPackage !== null &&
        unfinished.some(({ id, status }) => id === activeWorkPackage && status !== "implemented")
    ) {
        problems.push(
            `work package ${activeWorkPackage} is at verification without having passed its check`
        );
    }
    return problems;
}
