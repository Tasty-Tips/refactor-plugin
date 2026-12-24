/**
 * The two documents that look back, each in two parts: what the audits' artifacts say,
 * generated here and replaced every time, and what a person or a session makes of it, which
 * is kept word for word.
 *
 * - `audits/<id>/retrospective.md`, of one closed audit: how discovery, review, planning and
 *   verification went, by the numbers, then the judgement.
 * - `practices.md`, beside the backlog, of all closed audits: which causes keep coming back
 *   and what the plans proposed against them, then proposals for the repository's practices.
 *
 * Neither changes a rule, a config, a method or a line of source, and nothing here commits:
 * a proposal is a proposal until the operator carries it out.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { OPEN_STATUSES, isConfirmed, readBacklog } from "./backlog.mjs";
import { mergedInto } from "./consolidation.mjs";
import { reconcile } from "./coverage.mjs";
import { unusedMethods } from "./inventory.mjs";
import { cell, prose } from "./markdown.mjs";
import { PRACTICES, Problems, artifactRoot, throughLink, writeText } from "./project.mjs";
import { table, tally } from "./report.mjs";
import { documents } from "./stages.mjs";

const JUDGEMENT = "## Judgement";
const PROPOSALS = "## Proposals";
const LISTED = 15;
/** From the strongest guard to the weakest: the order in which prevention is worth having. */
const PREVENTION = [
    "type-system",
    "tooling",
    "shared-code",
    "test",
    "documentation",
    "instructions",
];

const JUDGEMENT_TEMPLATE = `${JUDGEMENT}

Not written yet.
`;
const PROPOSALS_TEMPLATE = `${PROPOSALS}

None written yet.
`;

/**
 * Writes the generated part of a document and keeps the written part.
 *
 * @param {string} root
 * @param {string} rel
 * @param {string[]} generated Lines; text an agent wrote is escaped and on one line, so none
 *   of them can pass for the heading.
 * @param {string} heading The line the written part starts with.
 * @param {string} template The written part of a new document.
 * @returns {boolean} True when a written part was there and kept.
 * @throws {Problems} When the document is reached through a link, or has lost its heading.
 */
function writeKeeping(root, rel, generated, heading, template) {
    if (throughLink(root, rel))
        throw new Problems([`${rel} is, or lies behind, a symbolic link: nothing was written`]);
    const file = join(root, rel);
    let written = template;
    const exists = existsSync(file);
    if (exists) {
        const text = readFileSync(file, "utf8");
        // Also with the line endings of another editor, and as the file's last line
        const at = text.search(new RegExp(`(?<![^\\n])${heading}[ \\t]*(?:\\r?\\n|$(?![^]))`));
        if (at === -1) {
            throw new Problems([
                `${rel} has no "${heading}" line any more, so what was written there cannot be told from what is generated: put the line back above it, or move the file away`,
            ]);
        }
        written = text.slice(at);
    }
    writeText(file, `${[...generated, ""].join("\n")}${written}`);
    return exists && written !== template;
}

const percent = (part, whole) => (whole === 0 ? "" : `${Math.round((100 * part) / whole)}%`);
const listed = (rows) => rows.slice(0, LISTED);
const more = (rows) =>
    rows.length > LISTED ? [`${rows.length - LISTED} more are not listed.`, ""] : [];

/** The prevention proposals of a plan, strongest kind first. */
const preventionOf = (plan) =>
    (plan?.initiatives ?? [])
        .flatMap((initiative) =>
            (initiative.prevention ?? []).map((entry) => ({ ...entry, initiative }))
        )
        .sort((a, b) => PREVENTION.indexOf(a.kind) - PREVENTION.indexOf(b.kind));

/**
 * @param {import("./project.mjs").AuditContext} context A closed audit.
 * @returns {Promise<string[]>} The measured part of its retrospective.
 */
async function measured(context) {
    const { audit, state } = context;
    const docs = await documents(context);
    const { inventory, assignments, catalogue, findings, reviewed, plan, log, preflight } = docs;
    const all = [...findings.values()].flatMap((document) => document.findings);
    const away = mergedInto(plan);
    const result =
        inventory && assignments
            ? reconcile(inventory, assignments.assignments, catalogue, findings, log)
            : null;
    const cellsPer = new Map();
    for (const entry of result?.assignments ?? []) {
        for (const { method, cells, byStatus } of entry.methods) {
            const sum = cellsPer.get(method) ?? { cells: 0, examined: 0 };
            sum.cells += cells;
            sum.examined += byStatus.examined ?? 0;
            cellsPer.set(method, sum);
        }
    }
    const names = [...new Set([...cellsPer.keys(), ...all.map(({ method }) => method)])].sort();
    const decided = (list, decision) =>
        list.filter(({ id }) => reviewed.get(id)?.decision === decision);
    const rejections = decided(all, "reject").map(({ id }) => reviewed.get(id));
    const corrected = [...reviewed.values()].filter(
        ({ reportedAs, type }) => reportedAs && reportedAs !== type
    );
    const packages = state.workPackages;
    const failures = packages.filter(({ verificationFailures }) => verificationFailures > 0);
    const ids = (list) => list.map(({ id }) => id).join(", ") || "none";
    const selected = new Set(state.selection?.initiatives ?? []);
    const approved = packages.length > 0;
    const prevention = preventionOf(plan);
    const missing = (preflight?.tools ?? []).filter(({ available }) => !available);
    const skipped = (state.baseline ?? []).filter(({ exitCode }) => exitCode === null);

    return [
        `# Retrospective of audit ${audit.id}`,
        "",
        `Everything above "${JUDGEMENT.slice(3)}" is generated from the audit's artifacts (the retrospective command) and is replaced when the command runs again. The rest is written by hand and kept. Nothing here changes a rule: a change it proposes is the operator's to make.`,
        "",
        "## Measured",
        "",
        `- ${state.analysis ? `An analysis with ${state.analysis.method}: nothing was reviewed or planned` : "A whole audit"}; plugin ${state.pluginVersion}; scope: ${state.scope.map(prose).join(", ") || "the whole repository"}`,
        `- Stages: ${["preflight", ...state.history.map(({ to }) => to)].join(" → ")}`,
        "",
        "### Methods",
        "",
        "How many of a method's findings the review kept says how much the method can be trusted here; a method that covered many files and found nothing may be a clean repository or a method that asks the wrong question.",
        "",
        ...table(
            [
                "Method",
                "Cells",
                "Opened",
                "Findings",
                "Accepted",
                "Rejected",
                "Merged",
                "Rejected, of all",
            ],
            names.map((method) => {
                const own = all.filter((finding) => finding.method === method);
                const { cells = 0, examined = 0 } = cellsPer.get(method) ?? {};
                const accepted = decided(own, "accept").filter(({ id }) => !away.has(id));
                const rejected = decided(own, "reject").length;
                return [
                    method,
                    cells,
                    percent(examined, cells),
                    own.length,
                    accepted.length,
                    rejected,
                    own.length === 0
                        ? 0
                        : decided(own, "merge").length +
                          own.filter(({ id }) => away.has(id)).length,
                    percent(rejected, own.length),
                ];
            })
        ),
        "### Review",
        "",
        `- Rejections by reason: ${
            tally(rejections, ({ rejectionReason }) => rejectionReason)
                .map(([reason, n]) => `${n} ${reason}`)
                .join(", ") || "none"
        }`,
        `- Findings the reviewer made report-only: ${ids(corrected)}`,
        `- Merged in consolidation: ${away.size}; conflicts left to the operator: ${plan?.consolidation.conflicts.length ?? 0}; pairs on the same code kept apart: ${plan?.consolidation.distinct.length ?? 0}`,
        "",
        "### Coverage and tools",
        "",
        ...(result
            ? [
                  `- Cells by status: ${
                      Object.entries(result.counts)
                          .sort()
                          .map(([status, n]) => `${n} ${status}`)
                          .join(", ") || "none"
                  }`,
                  `- Claimed as examined without the file having been opened: ${result.claimedNotOpened}`,
                  `- Files no method applies to: ${result.noMethodApplies.map(({ category, files }) => `${files} ${category}`).join(", ") || "none"}`,
                  `- Methods with nothing to judge in this scope: ${unusedMethods(catalogue, assignments.assignments).join(", ") || "none"}`,
              ]
            : ["- The inventory or the assignments cannot be read: coverage is not known"]),
        `- Evidence the specialists asked for: ${[...findings.values()].flatMap(({ evidenceRequests }) => evidenceRequests).length} requests`,
        `- Tools the checks start that were not found: ${missing.map(({ name }) => cell(name)).join(", ") || "none"}; checks skipped: ${skipped.length}`,
        "",
        "### Plan and rework",
        "",
        `- Initiatives: ${plan?.initiatives.length ?? 0}, ${approved ? `approved: ${[...selected].join(", ")}` : "none approved"}`,
        `- Deferred findings: ${(plan?.deferred ?? []).map(({ findingId }) => findingId).join(", ") || "none"}`,
        `- Work packages verified: ${ids(packages.filter(({ status }) => status === "verified"))}; dropped by the operator: ${ids(packages.filter(({ status, dropped }) => status === "dropped" && !dropped?.delegated))}${packages.some(({ dropped }) => dropped?.delegated) ? `; dropped by delegation: ${ids(packages.filter(({ dropped }) => dropped?.delegated))}` : ""}`,
        `- Failed verifications: ${failures.map(({ id, verificationFailures }) => `${id} (${verificationFailures})`).join(", ") || "none"}; verifiers overruled: ${ids(packages.filter(({ overruled }) => overruled))}`,
        "",
        "### Prevention the plan proposed",
        "",
        ...table(
            ["Kind", "Initiative", "Approved", "Proposal"],
            prevention.map(({ kind, proposal, initiative }) => [
                kind,
                `${initiative.id}: ${cell(initiative.title)}`,
                approved && selected.has(initiative.id) ? "yes" : "no",
                cell(proposal),
            ])
        ),
    ];
}

/**
 * Writes the retrospective of a closed audit.
 *
 * @param {import("./project.mjs").AuditContext} context A closed audit.
 * @returns {Promise<{ rel: string, kept: boolean }>} `kept`: a judgement was there and stays.
 */
export async function writeRetrospective(context) {
    const rel = `${context.audit.rel}/retrospective.md`;
    const kept = writeKeeping(
        context.root,
        rel,
        await measured(context),
        JUDGEMENT,
        JUDGEMENT_TEMPLATE
    );
    return { rel, kept };
}

/**
 * Writes `practices.md`: what keeps coming back over all closed audits.
 *
 * @param {import("./project.mjs").AuditContext} repository
 * @param {{ contexts: import("./project.mjs").AuditContext[], unreadable: string[] }} closed
 * @returns {Promise<{ rel: string, kept: boolean, items: number, audits: number }>}
 */
export async function writePractices(repository, closed) {
    const contexts = [];
    const unreadable = [...closed.unreadable];
    const plans = new Map();
    // One audit whose records this plugin cannot follow (an analysis with a method it no
    // longer has) must not hide the others
    for (const context of closed.contexts) {
        try {
            plans.set(context, (await documents(context)).plan);
            contexts.push(context);
        } catch (error) {
            if (!(error instanceof Problems)) throw error;
            unreadable.push(context.audit.id);
        }
    }
    const { root, config } = repository;
    const backlog = await readBacklog(repository);
    // What a reviewer refused is no cause of anything; what nobody reviewed is only a claim
    const standing = backlog.items.filter(isConfirmed);
    const auditsOf = (item) => new Set(item.sources.map(({ auditId }) => auditId));
    const byMethod = tally(standing, ({ method }) => method)
        .map(([method, n]) => ({
            method,
            n,
            own: standing.filter((item) => item.method === method),
        }))
        .sort((a, b) => b.n - a.n);
    const paths = tally(
        standing.flatMap((item) => item.paths),
        (path) => path
    )
        .filter(([, n]) => n > 1)
        .sort(([, a], [, b]) => b - a);
    const again = standing.filter((item) => auditsOf(item).size > 1);
    const prevention = [];
    const retrospectives = [];
    for (const context of contexts) {
        for (const entry of preventionOf(plans.get(context)))
            prevention.push({ ...entry, audit: context.audit });
        if (existsSync(join(context.audit.dir, "retrospective.md")))
            retrospectives.push(context.audit.rel);
    }
    prevention.sort((a, b) => PREVENTION.indexOf(a.kind) - PREVENTION.indexOf(b.kind));
    const analyses = contexts.filter(({ state }) => state.analysis).length;
    const generated = [
        "# Engineering practices",
        "",
        `Everything above "${PROPOSALS.slice(3)}" is generated from the backlog and the closed audits (the practices command) and is replaced when the command runs again. The rest is written by hand and kept. A proposal changes nothing by itself: the operator decides, and carries it out outside the audits.`,
        "",
        "## Measured",
        "",
        `${contexts.length} closed audits, ${analyses} of them analyses; ${backlog.items.length} backlog items, ${standing.length} of them confirmed in a review.`,
        "",
        ...(unreadable.length > 0
            ? [`Left out, their state cannot be read: ${unreadable.map(prose).join(", ")}.`, ""]
            : []),
        "### Causes, by method",
        "",
        "Confirmed items only. Many items of one method, or items spread over many files, are a missing rule more often than many mistakes.",
        "",
        ...table(
            ["Method", "Confirmed", "Open", "Files", "Examples"],
            byMethod.map(({ method, n, own }) => [
                method,
                n,
                own.filter(({ status }) => OPEN_STATUSES.includes(status)).length,
                new Set(own.flatMap((item) => item.paths)).size,
                own
                    .slice(0, 3)
                    .map(({ id, title }) => `${id} ${cell(title)}`)
                    .join("; "),
            ])
        ),
        "### Found again by a later audit",
        "",
        ...table(
            ["Item", "Status", "Method", "Title", "Audits"],
            listed(again).map((item) => [
                item.id,
                item.status,
                item.method,
                cell(item.title),
                [...auditsOf(item)].join(", "),
            ])
        ),
        ...more(again),
        "### Files with more than one confirmed item",
        "",
        ...table(
            ["File", "Items"],
            listed(paths).map(([path, n]) => [cell(path), n])
        ),
        ...more(paths),
        "### Prevention the plans proposed",
        "",
        "Strongest guard first.",
        "",
        ...table(
            ["Kind", "Audit", "Initiative", "Proposal"],
            prevention.map(({ kind, proposal, initiative, audit }) => [
                kind,
                audit.id,
                `${initiative.id}: ${cell(initiative.title)}`,
                cell(proposal),
            ])
        ),
        `Retrospectives: ${retrospectives.map((rel) => `\`${rel}/retrospective.md\``).join(", ") || "none written yet"}.`,
        "",
    ];
    const rel = `${artifactRoot(config)}/${PRACTICES}`;
    const kept = writeKeeping(root, rel, generated, PROPOSALS, PROPOSALS_TEMPLATE);
    return { rel, kept, items: standing.length, audits: contexts.length };
}
