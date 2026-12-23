/**
 * Scores the findings of an audit or an analysis of the fixture repository against what is
 * seeded in it (`evals/fixtures/mini-monorepo.seeds.json`): per method, which seeded
 * positives were found (recall), which seeded negatives were reported (false positives), and
 * how many other findings there are, which a person reads. Where the audit has reviews and a
 * plan it also says what became of the seeds of the later stages: whether the seeded
 * duplicate was merged, the seeded conflict recorded as one, and the seeded false positive
 * rejected. Deterministic: it reads the audit's files and matches paths and patterns,
 * nothing else.
 *
 *   node evals/lib/score.mjs <audit folder> [<audit folder> ...]
 */

import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SEEDS = join(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "fixtures",
    "mini-monorepo.seeds.json"
);

/** @returns {any} The fixture's seeds. */
export const loadSeeds = () => JSON.parse(readFileSync(SEEDS, "utf8"));

const under = (path, prefix) => path === prefix || path.startsWith(`${prefix}/`);

/** True when a finding is about a seed: it cites one of its paths and its text matches. */
const hits = (finding, seed) =>
    finding.evidence.some(({ path }) => seed.paths.includes(path)) &&
    new RegExp(seed.pattern, "i").test(JSON.stringify(finding));

/**
 * @typedef {object} MethodScore
 * @property {string[]} found The seeded positives a finding reports.
 * @property {string[]} missed The seeded positives no finding reports.
 * @property {string[]} reported The seeded negatives a finding reports: false positives.
 * @property {string[]} inCleanScope Findings that lie wholly in a scope with nothing to find, or
 *   any finding when every file looked at lies in such a scope.
 * @property {string[]} other Findings that match no seed: neither counted for nor against.
 */

/**
 * @param {any} seeds
 * @param {any[]} findings The findings of every findings file, together.
 * @param {string[]} [methods] The methods that were applied; all seeded ones when left out.
 * @param {Set<string> | null} [files] The files that were looked at; a seed outside them is
 *   not counted. All files when left out.
 * @returns {{ methods: Record<string, MethodScore>, positives: number, found: number, negatives: number, falsePositives: number }}
 */
export function score(seeds, findings, methods = Object.keys(seeds.methods), files = null) {
    const result = { methods: {}, positives: 0, found: 0, negatives: 0, falsePositives: 0 };
    // Every file looked at lies in a scope with nothing to find: whatever is reported there
    // is a false positive, also when its evidence cites files outside the scope
    const clean = (path) => seeds.cleanScopes.some((scope) => under(path, scope));
    const allClean = Boolean(files) && files.size > 0 && [...files].every(clean);
    for (const method of methods) {
        const inScope = (seed) => !files || seed.paths.some((path) => files.has(path));
        const all = seeds.methods[method] ?? { positives: [], negatives: [] };
        const seeded = {
            positives: all.positives.filter(inScope),
            negatives: all.negatives.filter(inScope),
        };
        const own = findings.filter((finding) => finding.method === method);
        // Every finding counts once: for a positive before against a negative (a finding
        // may cite the negative as the exception it is), a negative before a clean scope
        const matched = new Set();
        const mark = (candidates) => (seed) => {
            const by = candidates().filter((finding) => hits(finding, seed));
            for (const finding of by) matched.add(finding.id);
            return by.length > 0;
        };
        const found = seeded.positives.filter(mark(() => own)).map(({ id }) => id);
        const rest = own.filter((finding) => !matched.has(finding.id));
        const reported = seeded.negatives.filter(mark(() => rest)).map(({ id }) => id);
        const inCleanScope = own
            .filter(
                (finding) =>
                    !matched.has(finding.id) &&
                    (allClean || finding.evidence.every(({ path }) => clean(path)))
            )
            .map(({ id }) => id);
        for (const id of inCleanScope) matched.add(id);
        result.methods[method] = {
            found,
            missed: seeded.positives.map(({ id }) => id).filter((id) => !found.includes(id)),
            reported,
            inCleanScope,
            other: own.map(({ id }) => id).filter((id) => !matched.has(id)),
        };
        result.positives += seeded.positives.length;
        result.found += found.length;
        result.negatives += seeded.negatives.length;
        result.falsePositives += reported.length + inCleanScope.length;
    }
    return result;
}

/** True when a finding is the one a seed of the later stages describes; a seed may name several methods. */
const isSeeded = (finding, seed) =>
    [seed.method].flat().includes(finding.method) && hits(finding, seed);

/**
 * @param {any} seeds
 * @param {{ findings: any[], decisions: Map<string, any>, plan: any | null }} audit
 * @returns {{ duplicates: Record<string, string>, conflicts: Record<string, string>, falsePositives: Record<string, string> }}
 *   Per seed, what the audit made of it.
 */
export function scoreConsolidation(seeds, { findings, decisions, plan }) {
    const { duplicates, conflicts, falsePositives } = seeds.consolidation;
    /** The reported findings behind each side of a seed, or null when a side is missing. */
    const sides = (seed) => {
        const found = seed.findings.map((side) =>
            findings.filter((finding) => isSeeded(finding, side)).map(({ id }) => id)
        );
        return found.every((ids) => ids.length > 0) ? found : null;
    };
    /** True when some group holds a finding of every side. */
    const together = (found, groups) =>
        groups.some((group) => found.every((ids) => ids.some((id) => group.includes(id))));
    const reviewMerges = [...decisions]
        .filter(([, decision]) => decision.decision === "merge")
        .map(([id, decision]) => [id, decision.mergeInto]);
    const merges = [
        ...(plan?.consolidation.merges ?? []).map((merge) => [merge.into, ...merge.findingIds]),
        ...reviewMerges,
    ];
    const result = { duplicates: {}, conflicts: {}, falsePositives: {} };
    for (const seed of duplicates) {
        const found = sides(seed);
        result.duplicates[seed.id] = !found
            ? "not both reported"
            : together(found, merges)
              ? "merged"
              : "not merged";
    }
    for (const seed of conflicts) {
        const found = sides(seed);
        const recorded = (plan?.consolidation.conflicts ?? []).map(({ findingIds }) => findingIds);
        result.conflicts[seed.id] = !found
            ? "not both reported"
            : together(found, recorded)
              ? "recorded as a conflict"
              : "not recorded";
    }
    for (const seed of falsePositives) {
        const reported = findings.filter((finding) => isSeeded(finding, seed));
        const open = reported.filter(({ id }) => decisions.get(id)?.decision !== "reject");
        result.falsePositives[seed.id] =
            reported.length === 0
                ? "not reported"
                : open.length > 0
                  ? "not rejected"
                  : `rejected (${[...new Set(reported.map(({ id }) => decisions.get(id).rejectionReason))].join(", ")})`;
    }
    return result;
}

/**
 * @param {string} auditDir An audit's folder.
 * @returns {{ findings: any[], methods: string[], files: Set<string>, decisions: Map<string, any>, plan: any | null }}
 *   Its findings, the methods its assignments applied, the files of its inventory, the
 *   reviewers' decisions by finding and the plan, as far as the audit has them.
 */
export function readAudit(auditDir) {
    const dir = join(auditDir, "discoveries");
    const findings = existsSync(dir)
        ? readdirSync(dir)
              .filter((name) => name.endsWith(".findings.json"))
              .flatMap((name) => JSON.parse(readFileSync(join(dir, name), "utf8")).findings)
        : [];
    const read = (name) => JSON.parse(readFileSync(join(auditDir, name), "utf8"));
    const reviews = join(auditDir, "reviews");
    const decisions = new Map(
        (existsSync(reviews) ? readdirSync(reviews) : [])
            .filter((name) => name.endsWith(".review.json"))
            .flatMap((name) => JSON.parse(readFileSync(join(reviews, name), "utf8")).decisions)
            .map((decision) => [decision.findingId, decision])
    );
    return {
        findings,
        decisions,
        plan: existsSync(join(auditDir, "plan.json")) ? read("plan.json") : null,
        methods: [
            ...new Set(read("assignments.json").assignments.flatMap((a) => a.methods)),
        ].sort(),
        files: new Set(read("inventory.json").files.map(({ path }) => path)),
    };
}

if (
    process.argv[1] &&
    realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
    const dirs = process.argv.slice(2);
    if (dirs.length === 0) {
        console.error("Usage: node score.mjs <audit folder> [<audit folder> ...]");
        process.exitCode = 2;
    }
    const seeds = loadSeeds();
    const total = { positives: 0, found: 0, negatives: 0, falsePositives: 0 };
    for (const dir of dirs) {
        const audit = readAudit(dir);
        const { findings, methods, files } = audit;
        const result = score(seeds, findings, methods, files);
        console.log(`${dir}: ${findings.length} findings`);
        for (const [method, entry] of Object.entries(result.methods)) {
            console.log(
                `  ${method}: found ${entry.found.join(", ") || "-"}; missed ${entry.missed.join(", ") || "-"}; seeded negatives reported ${entry.reported.join(", ") || "-"}; in a clean scope ${entry.inCleanScope.join(", ") || "-"}; other ${entry.other.join(", ") || "-"}`
            );
        }
        for (const key of Object.keys(total)) total[key] += result[key];
        if (audit.decisions.size > 0 || audit.plan) {
            for (const [kind, entries] of Object.entries(scoreConsolidation(seeds, audit)))
                for (const [id, outcome] of Object.entries(entries))
                    console.log(`  ${kind}: ${id}: ${outcome}`);
        }
    }
    console.log(
        `seeded positives found: ${total.found} of ${total.positives}; false positives: ${total.falsePositives} (of ${total.negatives} seeded negatives, and findings in a clean scope)`
    );
}
