/**
 * The backlog: every finding of every audit of a repository, kept beside the audits and
 * carried from one to the next. An item is a fingerprint (the finding's type, method,
 * evidence paths and symbols); a finding of a later audit with the same fingerprint is the
 * same item, and adds to its history instead of replacing it. The fingerprint is
 * approximate by design: it proposes that two findings are one, it does not prove it.
 * Within one audit the judgement is a person's or an agent's: a finding a reviewer merged
 * into another of its assignment, or the plan's consolidation merged into one of another
 * assignment, is that other finding's item, with both as its sources.
 * Folding an audit in is repeatable: an audit's own entries are replaced, never doubled.
 * A finding fixed outside an audit is recorded on the last source of its item, with the
 * commit: folding derives an item's status from its sources, and a later audit that finds it
 * again adds a source after it, which opens the item again.
 */

import { existsSync } from "node:fs";
import { join } from "node:path";

import { mergedInto } from "./consolidation.mjs";
import { canonicalJson, textHash } from "./hashing.mjs";
import { cell } from "./markdown.mjs";
import { Problems, artifactRoot, readArtifact, writeArtifact, writeText } from "./project.mjs";

/** Statuses a new, unreviewed finding replaces. */
const UNDECIDED = ["discovered", "verified", "resolved", "obsolete"];
/** The states in which an item still waits for something. */
export const OPEN_STATUSES = ["discovered", "validated", "deferred", "approved", "in-progress"];

/** @returns {string} The backlog's path, repository-relative. */
export const backlogPath = (config) => `${artifactRoot(config)}/backlog.json`;

/**
 * @param {import("./project.mjs").AuditContext} context
 * @returns {Promise<any>} The backlog; an empty one when the repository has none yet.
 * @throws {Problems} When the file is not a valid backlog.
 */
export async function readBacklog({ root, config }) {
    const rel = backlogPath(config);
    if (!existsSync(join(root, rel))) return { schemaVersion: 1, items: [] };
    return readArtifact(join(root, rel), "backlog", rel);
}

const sorted = (values) => [...new Set(values)].sort();

/**
 * @param {any} finding A finding of a findings file, or a reviewed one: a reviewer that made
 *   it report-only did not make it another finding.
 * @returns {{ fingerprint: string, paths: string[], symbols: string[] }}
 */
export function fingerprintOf(finding) {
    const paths = sorted(finding.evidence.map(({ path }) => path));
    const symbols = sorted(finding.evidence.flatMap(({ symbol }) => (symbol ? [symbol] : [])));
    return {
        paths,
        symbols,
        fingerprint: textHash(
            canonicalJson({
                type: finding.reportedAs ?? finding.type,
                method: finding.method,
                paths,
                symbols,
            })
        ),
    };
}

/**
 * Where one finding of the audit stands.
 *
 * @param {any} finding
 * @param {{ reviewed: Map<string, any>, plan: any, record: any, state: any }} audit
 * @returns {string} A backlog status.
 */
function statusOf(finding, { reviewed, plan, record, state }) {
    const decision = reviewed.get(finding.id)?.decision;
    if (!decision) return "discovered";
    if (decision === "reject") return "rejected";
    const type = reviewed.get(finding.id).type ?? finding.type;
    if (type !== "refactoring" || !plan) return "validated";
    if (plan.deferred.some(({ findingId }) => findingId === finding.id)) return "deferred";
    const initiative = plan.initiatives.find(({ findingIds }) => findingIds.includes(finding.id));
    if (!initiative || !record?.selectedInitiatives.includes(initiative.id)) return "validated";
    const packages = plan.workPackages.filter(({ initiativeId }) => initiativeId === initiative.id);
    // A package that an approval by delegation left out leaves its part of the finding open
    if (
        (record.delegated?.leftOut ?? []).some(({ id }) =>
            packages.some((wp) => wp.id === id && wp.findingIds.includes(finding.id))
        )
    )
        return "validated";
    const progress = packages.map(
        ({ id }) => state.workPackages.find((entry) => entry.id === id)?.status
    );
    if (progress.length > 0 && progress.every((status) => status === "verified")) return "verified";
    // Work the operator gave up is not done: the finding stands, validated, for a later audit
    if (progress.includes("dropped")) return "validated";
    return progress.some(Boolean) ? "in-progress" : "approved";
}

/** The status after another audit's: a finding nobody reviewed undoes no decision. */
const later = (known, status) =>
    status === "discovered" && !UNDECIDED.includes(known) ? known : status;

/** What a source left its item as: what its audit did, or fixed since, outside an audit. */
const leftAs = ({ status, resolvedIn }) => (resolvedIn ? "resolved" : status);

/** True when a review once accepted the item, whatever became of it since. */
export const isConfirmed = (item) =>
    item.status !== "rejected" &&
    item.sources.some(({ status }) => !["discovered", "rejected", "obsolete"].includes(status));

/**
 * Folds one audit's findings into the backlog.
 *
 * @param {any} backlog
 * @param {{ auditId: string, findings: any[], reviewed: Map<string, any>, plan: any, record: any, state: any, tracked: Set<string> }} audit
 *   `findings` are all findings of the audit; `tracked` the files git tracks now.
 * @returns {any} The new backlog.
 */
export function foldAudit(backlog, audit) {
    const { auditId, findings, reviewed, tracked } = audit;
    const consolidated = mergedInto(audit.plan);
    const items = new Map();
    for (const item of backlog.items) {
        // Folding again starts from what the other audits left
        const sources = item.sources.filter((source) => source.auditId !== auditId);
        if (sources.length > 0) items.set(item.fingerprint, { ...item, sources });
    }
    const touched = new Set();
    const byId = new Map(findings.map((finding) => [finding.id, finding]));
    for (const finding of findings) {
        const decision = reviewed.get(finding.id);
        // A finding merged into another one is that other finding: one item, two sources.
        // In review within an assignment, in consolidation across them
        const reviewedInto = decision?.decision === "merge" ? decision.mergeInto : finding.id;
        const into =
            consolidated.get(reviewedInto) ??
            (reviewedInto === finding.id ? undefined : reviewedInto);
        const merged = into !== undefined && byId.has(into);
        const target = merged ? byId.get(into) : finding;
        const { fingerprint, paths, symbols } = fingerprintOf(target);
        const status = statusOf(target, audit);
        const item = items.get(fingerprint) ?? {
            id: `B-${fingerprint.slice(0, 10)}`,
            fingerprint,
            type: target.type,
            method: target.method,
            title: target.title,
            paths,
            symbols,
            status,
            sources: [],
        };
        item.title = target.title;
        // An analysis reviews nothing: finding again what an audit decided on does not
        // undo the decision, on its type or its status. What was fixed or gone and is found
        // again is open again
        if (reviewed.has(target.id)) item.type = reviewed.get(target.id).type ?? target.type;
        item.status = later(item.status, status);
        item.sources.push({
            auditId,
            findingId: finding.id,
            status,
            ...(merged ? { mergedFrom: true } : {}),
        });
        items.set(fingerprint, item);
        touched.add(fingerprint);
    }
    for (const [fingerprint, item] of items) {
        if (touched.has(fingerprint)) continue;
        // What an earlier audit left open is obsolete once none of its files exists any more
        const last = item.sources.map(leftAs).reduce(later);
        item.status =
            OPEN_STATUSES.includes(last) &&
            item.paths.length > 0 &&
            !item.paths.some((path) => tracked.has(path))
                ? "obsolete"
                : last;
    }
    return {
        schemaVersion: 1,
        items: [...items.values()].sort((a, b) => (a.id < b.id ? -1 : 1)),
    };
}

/**
 * Records that open items were fixed in a commit outside an audit.
 *
 * @param {any} backlog
 * @param {string[]} ids
 * @param {string} commit The full commit id.
 * @returns {any} The new backlog.
 * @throws {Problems} When an id is unknown or its item is not open; then none is recorded.
 */
export function resolveItems(backlog, ids, commit) {
    const wanted = new Set(ids);
    const known = new Map(backlog.items.map((item) => [item.id, item]));
    const problems = [...wanted].flatMap((id) => {
        const item = known.get(id);
        if (!item) return [`"${id}" is no item of the backlog`];
        return OPEN_STATUSES.includes(item.status) ? [] : [`${id} is ${item.status}, not open`];
    });
    if (problems.length > 0) throw new Problems(problems);
    return {
        ...backlog,
        items: backlog.items.map((item) =>
            wanted.has(item.id)
                ? {
                      ...item,
                      status: "resolved",
                      sources: item.sources.with(-1, {
                          ...item.sources.at(-1),
                          resolvedIn: commit,
                      }),
                  }
                : item
        ),
    };
}

/**
 * The backlog's JSON with one line per item: it is committed at every close, and a change to
 * one item is then one changed line in git.
 *
 * @param {any} backlog
 * @returns {string}
 */
export function backlogJson({ schemaVersion, items }) {
    const lines = items.map((item) => `        ${JSON.stringify(item)}`).join(",\n");
    return [
        "{",
        `    "schemaVersion": ${JSON.stringify(schemaVersion)},`,
        ...(items.length === 0 ? ['    "items": []'] : ['    "items": [', lines, "    ]"]),
        "}",
    ].join("\n");
}

/**
 * @param {any} backlog
 * @returns {string} The backlog as Markdown.
 */
export function backlogMarkdown(backlog) {
    const counts = {};
    for (const { status } of backlog.items) counts[status] = (counts[status] ?? 0) + 1;
    return [
        "# Refactoring backlog",
        "",
        "Generated from `backlog.json`. Do not edit: the plugin writes it.",
        "",
        `${backlog.items.length} items: ${
            Object.entries(counts)
                .sort()
                .map(([status, n]) => `${n} ${status}`)
                .join(", ") || "none"
        }.`,
        "",
        ...(backlog.items.length === 0
            ? []
            : [
                  "| Item | Status | Type | Method | Title | Where | Seen in |",
                  "| --- | --- | --- | --- | --- | --- | --- |",
                  ...backlog.items.map((item) =>
                      [
                          "",
                          item.id,
                          item.status,
                          item.type,
                          item.method,
                          cell(item.title),
                          cell(item.paths.join(", ")),
                          cell(
                              item.sources
                                  .map(
                                      ({ auditId, findingId, resolvedIn }) =>
                                          `${auditId} ${findingId}${resolvedIn ? ` (fixed in ${resolvedIn.slice(0, 10)})` : ""}`
                                  )
                                  .join(", ")
                          ),
                          "",
                      ]
                          .join(" | ")
                          .trim()
                  ),
                  "",
              ]),
    ].join("\n");
}

/**
 * Writes the backlog and its Markdown.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {any} backlog
 * @returns {Promise<string>} The backlog's path, repository-relative.
 */
export async function writeBacklog({ root, config }, backlog) {
    const rel = backlogPath(config);
    await writeArtifact(join(root, rel), "backlog", backlog, backlogJson);
    writeText(join(root, rel.replace(/\.json$/, ".md")), backlogMarkdown(backlog));
    return rel;
}
