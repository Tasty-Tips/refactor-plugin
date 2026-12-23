/**
 * Consolidation: what becomes of findings that concern the same code once every assignment
 * has been reviewed. A reviewer sees one assignment, so only here can two findings of two
 * assignments turn out to be one cause, or two recommendations turn out to exclude each
 * other. The architect records the outcome in the plan's `consolidation` block; this module
 * finds the pairs it must speak about and checks what it wrote:
 *
 * - a **merge** names the finding that stands for the cause and the ones that restate it;
 *   the plan holds the first, the others are recorded and planned nowhere;
 * - a **conflict** names findings whose recommendations cannot both be carried out, with
 *   the options. It is the operator's to resolve: no option is recommended, an initiative
 *   that plans a finding of the conflict must be one of its options, and a selection holds
 *   at most one of them (`plan.mjs`);
 * - **distinct** says, with a reason, that two findings on the same code are neither.
 *
 * Two accepted findings are a candidate pair when they cite the same symbol of the same
 * file. That is a prompt to look, not a judgement: the plan is refused while a candidate
 * pair is mentioned nowhere, and accepted whatever the architect then says about it.
 */

/** @param {string[]} values @returns {string[]} The values that occur more than once. */
import { plain } from "./markdown.mjs";

export const duplicates = (values) => [
    ...new Set(values.filter((value, index) => values.indexOf(value) !== index)),
];

/** @returns {Set<string>} The `path` + symbol anchors a finding's evidence names. */
const anchorsOf = (finding) =>
    new Set(finding.evidence.flatMap(({ path, symbol }) => (symbol ? [`${path} ${symbol}`] : [])));

/**
 * @param {Map<string, any>} findings Every reviewed finding, by id.
 * @returns {{ ids: [string, string], anchor: string }[]} The pairs of accepted findings that
 *   cite the same symbol of the same file, in the order of the findings; `anchor` is the
 *   first they share.
 */
export function candidatePairs(findings) {
    const accepted = [...findings.values()].filter((finding) => finding.decision === "accept");
    const pairs = [];
    for (const [index, first] of accepted.entries()) {
        const anchors = anchorsOf(first);
        for (const second of accepted.slice(index + 1)) {
            const anchor = [...anchorsOf(second)].find((entry) => anchors.has(entry));
            // The anchor is agent-written text that the CLI prints: one line, no control characters
            if (anchor) pairs.push({ ids: [first.id, second.id], anchor: plain(anchor) });
        }
    }
    return pairs;
}

const blockOf = (plan) => ({
    merges: plan.consolidation?.merges ?? [],
    conflicts: plan.consolidation?.conflicts ?? [],
    distinct: plan.consolidation?.distinct ?? [],
});

/**
 * @param {any} plan
 * @returns {Map<string, string>} For every finding the plan merged away, the finding it was
 *   merged into.
 */
export function mergedInto(plan) {
    const map = new Map();
    if (!plan) return map;
    for (const merge of blockOf(plan).merges)
        for (const id of merge.findingIds) if (!map.has(id)) map.set(id, merge.into);
    return map;
}

/**
 * @param {any} plan
 * @param {string[]} initiativeIds A selection.
 * @returns {string[]} A problem for every conflict of which the selection holds more than
 *   one option.
 */
export function conflictProblems(plan, initiativeIds) {
    const problems = [];
    for (const conflict of blockOf(plan).conflicts) {
        const chosen = [
            ...new Set(
                conflict.options
                    .map(({ initiativeId }) => initiativeId)
                    .filter((id) => id && initiativeIds.includes(id))
            ),
        ];
        if (chosen.length > 1) {
            problems.push(
                `initiatives ${chosen.join(" and ")} are alternatives of conflict ${conflict.id}: select one of them`
            );
        }
    }
    return problems;
}

/**
 * @param {any} plan
 * @param {Map<string, any>} findings Every reviewed finding, by id.
 * @returns {string[]} What is wrong with the plan's consolidation; empty when it holds.
 */
export function consolidationProblems(plan, findings) {
    const { merges, conflicts, distinct } = blockOf(plan);
    const problems = [];
    const accepted = (id, where) => {
        const finding = findings.get(id);
        if (!finding) problems.push(`${where}: finding ${id} does not exist`);
        else if (finding.decision !== "accept")
            problems.push(`${where}: finding ${id} was not accepted in review`);
        return finding?.decision === "accept" ? finding : null;
    };

    const away = mergedInto(plan);
    for (const id of duplicates(merges.flatMap(({ findingIds }) => findingIds)))
        problems.push(`finding ${id} is merged twice`);
    for (const merge of merges) {
        const where = `merge into ${merge.into}`;
        const target = accepted(merge.into, where);
        if (away.has(merge.into))
            problems.push(
                `${where}: ${merge.into} is itself merged into ${away.get(merge.into)}; merge all of them into one finding`
            );
        for (const id of merge.findingIds) {
            const finding = accepted(id, where);
            if (id === merge.into) problems.push(`${where}: a finding is not merged into itself`);
            else if (finding && target && finding.type !== target.type)
                problems.push(
                    `${where}: ${id} is ${finding.type} and ${merge.into} is ${target.type}; a report-only finding and a refactoring finding are not one item`
                );
        }
    }

    for (const id of duplicates(conflicts.map(({ id }) => id)))
        problems.push(`conflict ${id} occurs twice`);
    for (const conflict of conflicts) {
        const where = `conflict ${conflict.id}`;
        for (const id of conflict.findingIds) {
            accepted(id, where);
            if (away.has(id))
                problems.push(
                    `${where}: finding ${id} is merged into ${away.get(id)}; name that finding`
                );
        }
        const options = conflict.options.flatMap(({ initiativeId }) =>
            initiativeId ? [initiativeId] : []
        );
        for (const id of duplicates(options))
            problems.push(`${where}: initiative ${id} is two of its options`);
        // A conflict nobody can choose in would be settled by the plan, never shown at approval
        if (options.length === 0)
            problems.push(
                `${where}: none of its options names an initiative; plan at least one side as an optional initiative so the operator is asked`
            );
        for (const id of new Set(options)) {
            const initiative = plan.initiatives.find((entry) => entry.id === id);
            if (!initiative) problems.push(`${where}: initiative ${id} does not exist`);
            else if (initiative.recommended)
                problems.push(
                    `${where}: initiative ${id} is recommended; an option of a conflict is the operator's choice and is never recommended`
                );
        }
        // Planning one side of a conflict outside its options would settle it unseen
        for (const initiative of plan.initiatives) {
            const held = initiative.findingIds.filter((id) => conflict.findingIds.includes(id));
            if (held.length > 1 && options.includes(initiative.id))
                problems.push(
                    `${where}: initiative ${initiative.id} plans ${held.join(" and ")}, more than one side of the conflict; an option carries out one recommendation, never a blend`
                );
            if (held.length > 0 && !options.includes(initiative.id))
                problems.push(
                    `${where}: initiative ${initiative.id} plans ${held.join(", ")} without being one of the conflict's options; that would resolve the conflict without the operator`
                );
        }
    }
    for (const initiative of plan.initiatives)
        for (const id of initiative.findingIds)
            if (away.has(id))
                problems.push(
                    `initiative ${initiative.id}: finding ${id} is merged into ${away.get(id)}; plan that finding`
                );
    for (const { findingId } of plan.deferred)
        if (away.has(findingId))
            problems.push(
                `deferred finding ${findingId} is merged into ${away.get(findingId)}; defer that finding`
            );
    const resolve = (id) => away.get(id) ?? id;
    for (const entry of distinct) {
        for (const id of entry.findingIds) accepted(id, "distinct findings");
        // One pair gets one verdict
        const targets = entry.findingIds.map(resolve);
        if (duplicates(targets).length > 0)
            problems.push(
                `distinct findings ${entry.findingIds.join(", ")}: some of them are merged into one finding; a pair is a merge or distinct, not both`
            );
        for (const conflict of conflicts)
            if (targets.filter((id) => conflict.findingIds.includes(id)).length > 1)
                problems.push(
                    `distinct findings ${entry.findingIds.join(", ")}: conflict ${conflict.id} holds more than one of them; a pair is a conflict or distinct, not both`
                );
    }

    // Every pair that cites the same code is spoken about, one way or another
    // A merged-away finding stands for the finding it was merged into
    const together = [...conflicts, ...distinct].map(({ findingIds }) => findingIds.map(resolve));
    for (const { ids, anchor } of candidatePairs(findings)) {
        const [first, second] = ids.map(resolve);
        if (first === second) continue;
        if (together.some((group) => group.includes(first) && group.includes(second))) continue;
        problems.push(
            `findings ${ids[0]} and ${ids[1]} cite the same code (${anchor}) and consolidation says nothing about them: record them as a merge (one cause), a conflict (recommendations that cannot both be carried out) or distinct (with the reason)`
        );
    }
    return problems;
}
