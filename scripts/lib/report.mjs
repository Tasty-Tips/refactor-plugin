/**
 * The audit's Markdown, generated from its JSON artifacts and never written by hand:
 * `summary.md` at every stage (where the audit stands and what it has so far), `plan.md`
 * when a plan is put forward, and `report.md` at the close (the summary, how the checks
 * compare with the baseline, and the measured part of a retrospective). Nothing here holds
 * the time it was generated: the same artifacts give the same text.
 */

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { mergedInto } from "./consolidation.mjs";
import { reconcile } from "./coverage.mjs";
import { cellsOf, unusedMethods } from "./inventory.mjs";
import { collisions } from "./preflight.mjs";
import { Problems, readArtifact } from "./project.mjs";
import { documents } from "./stages.mjs";
import { cell, code, prose } from "./markdown.mjs";

export const table = (head, rows) =>
    rows.length === 0
        ? ["None.", ""]
        : [
              `| ${head.join(" | ")} |`,
              `| ${head.map(() => "---").join(" | ")} |`,
              ...rows.map((row) => `| ${row.join(" | ")} |`),
              "",
          ];
const checkResult = (check) =>
    check.exitCode === null ? `skipped (${check.skipped})` : `exit ${check.exitCode}`;
export const tally = (items, key) => {
    const counts = new Map();
    for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
    return [...counts].sort(([a], [b]) => (a < b ? -1 : 1));
};
const LISTED = 20;
const some = (items) =>
    items.slice(0, LISTED).join(", ") +
    (items.length > LISTED ? `, and ${items.length - LISTED} more` : "");

function startSection(state, preflight) {
    if (!preflight) return [];
    const { repository, plugin, runtime, tools, inFlight } = preflight;
    const open = inFlight.branches.filter(({ landed }) => !landed);
    return [
        "## Start",
        "",
        `- Started ${preflight.startedAt} on \`${repository.startedOn}\`, ${repository.aheadOfBase} commits ahead of and ${repository.behindBase} behind \`${repository.baseBranch}\` (\`${repository.baseBranchCommit.slice(0, 10)}\`)`,
        `- Plugin ${plugin.version} (\`${plugin.fingerprint.slice(0, 10)}\`), Node.js ${runtime.node}, git ${runtime.git}, ${runtime.platform}`,
        `- Tools the checks start: ${tools.map((tool) => `${tool.name}${tool.available ? "" : " (not found)"}`).join(", ") || "none"}`,
        `- Backlog from earlier audits: ${preflight.backlog.items} items, ${preflight.backlog.open} open`,
        "",
        "Baseline of the checks:",
        "",
        ...table(
            ["Command", "Kind", "Result"],
            state.baseline.map((check) => [
                `\`${code(check.command)}\``,
                check.kind,
                checkResult(check),
            ])
        ),
        `Branches in flight: ${open.length}${inFlight.omitted > 0 ? ` listed, ${inFlight.omitted} more not listed` : ""}; ${inFlight.branches.length - open.length} whose work is already on the base branch.`,
        "",
        ...(open.length === 0
            ? []
            : table(
                  ["Branch", "Ahead", "Files", "Last commit", "Worktree", "Where"],
                  open.map((branch) => [
                      `\`${code(branch.name)}\``,
                      branch.ahead,
                      branch.files,
                      branch.lastCommit ?? "",
                      branch.worktree ? "yes" : "",
                      cell(branch.areas.join(", ")),
                  ])
              )),
    ];
}

const SEVERITIES = ["critical", "high", "medium", "low"];

/** What the audit found and will not plan: bugs, security and performance problems, the
 *  worst first. They are the operator's to act on, outside the audit. */
function reportOnlySection(all, reviewed, verdict) {
    const own = all
        .map((finding) => ({ ...finding, ...reviewed.get(finding.id) }))
        .filter(({ type, decision }) => type === "report-only" && decision !== "reject")
        .sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity));
    if (own.length === 0) return [];
    return [
        "Reported only (bugs, security and performance problems; no work package may carry one out):",
        "",
        ...table(
            ["Severity", "Finding", "Method", "Title", "Impact", "Review"],
            own.map((f) => [
                f.severity,
                f.id,
                f.method,
                cell(f.title),
                cell(f.impact),
                verdict(f.id),
            ])
        ),
    ];
}

function inventorySection(inventory, assignments, catalogue, findings) {
    if (!inventory) return [];
    const packages = new Set(inventory.files.map((file) => file.package));
    const byCategory = new Map();
    for (const file of inventory.files) {
        const entry = byCategory.get(file.category) ?? { files: 0, lines: 0, bytes: 0 };
        entry.files += 1;
        entry.lines += file.lines ?? 0;
        entry.bytes += file.bytes;
        byCategory.set(file.category, entry);
    }
    return [
        "## Inventory",
        "",
        `${inventory.files.length} files in ${packages.size} packages; ${inventory.excluded.length} files left out.`,
        "",
        ...table(
            ["Category", "Files", "Lines", "Bytes"],
            [...byCategory]
                .sort(([a], [b]) => (a < b ? -1 : 1))
                .map(([category, entry]) => [category, entry.files, entry.lines, entry.bytes])
        ),
        ...(inventory.excluded.length === 0
            ? []
            : [
                  "Left out:",
                  "",
                  ...table(
                      ["Reason", "Files"],
                      tally(inventory.excluded, ({ reason }) => cell(reason))
                  ),
              ]),
        ...(assignments
            ? [
                  "## Assignments",
                  "",
                  ...table(
                      ["Assignment", "Role", "Methods", "Files", "Findings file"],
                      assignments.assignments.map((assignment) => [
                          assignment.id,
                          assignment.role,
                          assignment.methods.join(", "),
                          cellsOf(inventory, assignment, catalogue).length,
                          findings.has(assignment.id) ? "valid" : "not yet",
                      ])
                  ),
                  ...(unusedMethods(catalogue, assignments.assignments).length > 0
                      ? [
                            `Methods with nothing to judge in this scope: ${unusedMethods(catalogue, assignments.assignments).join(", ")}.`,
                            "",
                        ]
                      : []),
              ]
            : []),
    ];
}

function coverageSection(result) {
    return [
        "## Coverage",
        "",
        `${result.cells} cells (one file under one method of one assignment).`,
        "",
        ...table(["Status", "Cells"], Object.entries(result.counts).sort()),
        ...(result.noMethodApplies.length > 0
            ? [
                  `No method of this audit applies to: ${result.noMethodApplies.map(({ category, files }) => `${files} ${category}`).join(", ")} files.`,
                  "",
              ]
            : []),
        ...(result.unaccounted.length > 0 ? [`Unaccounted: ${some(result.unaccounted)}`, ""] : []),
        ...(result.claimedNotOpened > 0
            ? [
                  `Claimed as examined without the file having been opened (counted as covered indirectly): ${result.claimedNotOpened} cells.`,
                  "",
              ]
            : []),
    ];
}

/**
 * @param {import("./project.mjs").AuditContext} context
 * @param {any | null} record The approval record, if any.
 * @param {{ close?: boolean }} [options] With `close`, the report: the closing checks and
 *   the retrospective too.
 * @returns {Promise<string>} Markdown.
 */
export async function buildMarkdown(context, record, { close = false } = {}) {
    const { audit, state } = context;
    const docs = await documents(context);
    const { inventory, assignments, catalogue, findings, reviewed, plan, log, preflight } = docs;
    const result =
        inventory && assignments
            ? reconcile(inventory, assignments.assignments, catalogue, findings, log)
            : null;
    const all = [...findings.values()].flatMap((document) => document.findings);
    const decision = (id) => reviewed.get(id)?.decision ?? "not reviewed";
    const consolidated = mergedInto(plan);
    /** The review's decision as shown: a rejection with its reason, a merge with its target. */
    const verdict = (id) => {
        const entry = reviewed.get(id);
        if (!entry) return "not reviewed";
        if (entry.decision === "reject") return `reject (${entry.rejectionReason})`;
        if (entry.decision === "merge") return `merge into ${entry.mergeInto}`;
        return consolidated.has(id)
            ? `accept; merged into ${consolidated.get(id)} in consolidation`
            : "accept";
    };
    const rejected = all.filter((f) => decision(f.id) === "reject");
    const conflicts = plan?.consolidation.conflicts ?? [];
    const merges = plan?.consolidation.merges ?? [];
    const count = (items, test) => items.filter(test).length;
    const requests = [...findings.values()].flatMap((document) => document.evidenceRequests);
    const evidenceDir = join(audit.dir, "evidence");
    const served = existsSync(evidenceDir)
        ? readdirSync(evidenceDir, { recursive: true }).filter(
              (file) => String(file).endsWith(".txt") && !String(file).startsWith("packages")
          ).length
        : 0;
    const methods = [...new Set(all.map((finding) => finding.method))].sort();

    return [
        `# Refactoring audit ${audit.id}${close ? "" : ": summary"}`,
        "",
        `Generated from the audit's JSON artifacts. Do not edit: the plugin's CLI writes it${close ? " (the report command)" : " at every stage"}.`,
        "",
        `- Stage: ${state.stage}`,
        ...(state.analysis
            ? [
                  `- An analysis with one method, \`${code(state.analysis.method)}\`: discovery only. Its findings are not reviewed; they go to the backlog as discovered, for a later audit to judge.`,
              ]
            : []),
        `- Branch \`${state.repository.branch}\`, base commit \`${state.repository.baseCommit}\``,
        `- Plugin ${state.pluginVersion}; scope: ${state.scope.length > 0 ? state.scope.join(", ") : "the whole repository"}`,
        `- Stages: ${["preflight", ...state.history.map(({ to }) => to)].join(" → ")}`,
        "",
        ...startSection(state, preflight),
        ...inventorySection(inventory, assignments, catalogue, findings),
        ...(result ? coverageSection(result) : []),
        ...(all.length > 0 || close
            ? [
                  "## Findings",
                  "",
                  ...table(
                      ["Finding", "Type", "Method", "Title", "Where", "Review"],
                      all.map((f) => [
                          f.id,
                          reviewed.get(f.id)?.type ?? f.type,
                          f.method,
                          cell(f.title),
                          cell([...new Set(f.evidence.map(({ path }) => path))].join(", ")),
                          verdict(f.id),
                      ])
                  ),
                  ...reportOnlySection(all, reviewed, verdict),
                  ...(rejected.length > 0
                      ? [
                            "Rejected in review, with the reviewer's reason:",
                            "",
                            ...rejected.map(
                                (f) =>
                                    `- ${f.id} (${reviewed.get(f.id).rejectionReason}): ${prose(reviewed.get(f.id).rationale)}`
                            ),
                            "",
                        ]
                      : []),
              ]
            : []),
        ...(plan || close
            ? [
                  "## Plan",
                  "",
                  ...table(
                      ["Initiative", "Title", "Group", "Findings", "Approved"],
                      (plan?.initiatives ?? []).map((i) => [
                          i.id,
                          cell(i.title),
                          i.recommended ? "recommended" : "optional",
                          i.findingIds.join(", "),
                          record?.selectedInitiatives.includes(i.id) ? "yes" : "no",
                      ])
                  ),
                  ...(merges.length > 0
                      ? [
                            "Merged in consolidation (one cause, found more than once):",
                            "",
                            ...table(
                                ["Kept", "Merged into it", "Reason"],
                                merges.map((merge) => [
                                    merge.into,
                                    merge.findingIds.join(", "),
                                    cell(merge.reason),
                                ])
                            ),
                        ]
                      : []),
                  ...(conflicts.length > 0
                      ? [
                            "Conflicting recommendations (left to the operator):",
                            "",
                            ...table(
                                [
                                    "Conflict",
                                    "Findings",
                                    "What they disagree on",
                                    "Options",
                                    "Chosen",
                                ],
                                conflicts.map((conflict) => [
                                    conflict.id,
                                    conflict.findingIds.join(", "),
                                    cell(conflict.summary),
                                    conflict.options
                                        .map(({ initiativeId }) => initiativeId ?? "no initiative")
                                        .join(", "),
                                    conflict.options
                                        .map(({ initiativeId }) => initiativeId)
                                        .filter(
                                            (id) => id && record?.selectedInitiatives.includes(id)
                                        )
                                        .join(", ") || "none",
                                ])
                            ),
                        ]
                      : []),
                  ...table(
                      [
                          "Work package",
                          "Initiative",
                          "Findings",
                          "Status",
                          "Commit",
                          "Failed verifications",
                          "Decision",
                      ],
                      (plan?.workPackages ?? []).map((wp) => {
                          const entry = state.workPackages.find(({ id }) => id === wp.id);
                          return [
                              wp.id,
                              wp.initiativeId,
                              wp.findingIds.join(", "),
                              entry?.status ?? "not started",
                              entry?.commit?.slice(0, 10) ?? "",
                              entry?.verificationFailures ?? 0,
                              entry?.dropped
                                  ? cell(`dropped${byWhom(entry.dropped)}: ${entry.dropped.reason}`)
                                  : entry?.overruled
                                    ? cell(
                                          `verifier overruled${byWhom(entry.overruled)}: ${entry.overruled.reason}`
                                      )
                                    : "",
                          ];
                      })
                  ),
                  ...(record
                      ? [
                            `Approved ${record.delegated ? `by delegation${record.delegated.confirmedAt ? " and confirmed by the operator" : ", not by the operator,"} ` : ""}digest \`${record.digest}\` at ${record.approvedAt}.`,
                            "",
                        ]
                      : []),
                  ...(state.declined
                      ? [
                            `${state.declined.delegated ? "The plan was declined as a whole by delegation" : "The operator declined the plan as a whole"} at ${state.declined.at}: ${prose(state.declined.reason)}. Nothing was approved or changed; the findings are in the backlog.`,
                            "",
                        ]
                      : []),
              ]
            : []),
        ...delegatedSection(state),
        ...(close ? await followUpSection(context, plan) : []),
        ...(close
            ? [
                  "## Checks",
                  "",
                  ...table(
                      ["Command", "Baseline", "At close"],
                      state.baseline.map((check) => {
                          const after = (state.closing ?? []).find(
                              (c) => c.kind === check.kind && c.command === check.command
                          );
                          return [
                              `\`${code(check.command)}\``,
                              checkResult(check),
                              after ? checkResult(after) : "not run",
                          ];
                      })
                  ),
                  "## Retrospective (measured)",
                  "",
                  ...table(
                      ["Method", "Findings", "Accepted", "Rejected", "Merged"],
                      methods.map((method) => {
                          const own = all.filter((f) => f.method === method);
                          return [
                              method,
                              own.length,
                              ...["accept", "reject", "merge"].map((d) =>
                                  count(own, (f) => decision(f.id) === d)
                              ),
                          ];
                      })
                  ),
                  `- Evidence requests: ${requests.length} asked, ${served} served.`,
                  `- Cells claimed as examined whose file the author never opened (counted as covered indirectly, not as examined): ${result?.claimedNotOpened ?? 0}.`,
                  `- Failed verifications: ${state.workPackages.reduce((sum, entry) => sum + (entry.verificationFailures ?? 0), 0)}.`,
                  `- Work packages the operator dropped: ${
                      state.workPackages
                          .filter(
                              ({ status, dropped }) => status === "dropped" && !dropped?.delegated
                          )
                          .map(({ id }) => id)
                          .join(", ") || "none"
                  }; verifiers overruled: ${
                      state.workPackages
                          .filter(({ overruled }) => overruled && !overruled.delegated)
                          .map(({ id }) => id)
                          .join(", ") || "none"
                  }.${state.delegated ? ' What was decided by delegation is listed under "Delegated decisions".' : ""}`,
                  `- Deferred findings: ${(plan?.deferred ?? []).map((d) => d.findingId).join(", ") || "none"}.`,
                  `- Consolidation: ${consolidated.size} findings merged into another one, ${conflicts.length} conflicts left to the operator, ${plan?.consolidation.distinct.length ?? 0} groups on the same code kept apart.`,
                  "",
              ]
            : []),
    ].join("\n");
}

const byWhom = ({ delegated }) => (delegated ? " by delegation" : "");

const KINDS = {
    approve: "Plan approved",
    decline: "Plan declined",
    "leave-out": "Left out of the approval",
    "settle-conflict": "Conflict settled",
    retry: "Sent back for another attempt",
    overrule: "Verifier overruled",
    drop: "Dropped",
};

/** Every decision nobody typed, with its reason; nothing for an audit without any. */
function delegatedSection({ delegated = [] }) {
    if (delegated.length === 0) return [];
    return [
        "## Delegated decisions",
        "",
        "Made in autonomous mode, which the operator granted this audit, and not by the operator. By: the decision agent, or a fixed rule of the plugin.",
        "",
        ...table(
            ["Decision", "Subject", "By", "At", "Reason"],
            delegated.map(({ kind, subject, by, at, reason, failure }) => [
                `${KINDS[kind]}${failure ? ` (failure ${failure})` : ""}`,
                subject,
                by,
                at,
                cell(reason),
            ])
        ),
    ];
}

/** What a person should still look at after an audit that decided for itself. */
async function followUpSection({ root, audit, state }, plan) {
    const { delegated = [] } = state;
    if (delegated.length === 0) return [];
    const titles = new Map((plan?.workPackages ?? []).map(({ id, title }) => [id, title]));
    const named = (id) => `${id}${titles.has(id) ? ` (${prose(titles.get(id))})` : ""}`;
    const lines = [];
    for (const { id, status, dropped, overruled } of state.workPackages) {
        if (status === "dropped" && dropped?.delegated)
            lines.push(
                `${named(id)} was dropped: its findings stay open in the backlog. ${prose(dropped.reason)}`
            );
        if (!overruled?.delegated) continue;
        const file = join(audit.dir, "verifications", `${id}.verification.json`);
        let unmet = [];
        try {
            unmet = (await readArtifact(file, "verification")).criteria.filter(({ met }) => !met);
        } catch (error) {
            if (!(error instanceof Problems)) throw error;
        }
        lines.push(
            `${named(id)} was committed against its verifier. ${unmet.length > 0 ? `Not met: ${unmet.map(({ criterion }) => prose(criterion)).join("; ")}` : prose(overruled.reason)}`
        );
    }
    for (const { kind, subject, reason, followUps = [] } of delegated) {
        if (kind === "leave-out")
            lines.push(`${named(subject)} was left out and not carried out. ${prose(reason)}`);
        for (const followUp of followUps) lines.push(`${named(subject)}: ${prose(followUp)}`);
    }
    return [
        "## Follow-ups",
        "",
        ...(lines.length > 0 ? lines.map((line) => `- ${line}`) : ["None."]),
        "",
    ];
}

/**
 * @param {{ id: string }} audit
 * @param {any} state
 * @param {any} plan
 * @param {{ initiatives: any[], workPackages: any[] }} selection What is put forward.
 * @param {string} digest
 * @param {any[]} flying The branches in flight, with their paths.
 * @returns {string} The plan as it is presented for approval, as Markdown.
 */
export function planMarkdown(audit, state, plan, selection, digest, flying) {
    const selected = new Set(selection.initiatives.map(({ id }) => id));
    const order = new Map(selection.workPackages.map(({ id }, index) => [id, index + 1]));
    const { merges, conflicts, distinct } = plan.consolidation;
    const ownerOf = new Map(plan.workPackages.map((wp) => [wp.id, wp.initiativeId]));
    /** The other initiatives whose work packages an initiative's own depend on. */
    const needs = (initiative) => [
        ...new Set(
            plan.workPackages
                .filter(({ initiativeId }) => initiativeId === initiative.id)
                .flatMap(({ dependsOn }) => dependsOn.map((id) => ownerOf.get(id)))
                .filter((id) => id && id !== initiative.id)
        ),
    ];
    const optionOf = (initiative) =>
        conflicts
            .filter(({ options }) => options.some((o) => o.initiativeId === initiative.id))
            .map(({ id }) => id);
    const section = (initiative) => [
        `### ${initiative.id}: ${prose(initiative.title)}`,
        "",
        `${selected.has(initiative.id) ? "Put forward for approval" : "Not selected"}.`,
        "",
        `- Objective: ${prose(initiative.objective)}`,
        `- Design: ${prose(initiative.chosenDesign)}`,
        `- Findings: ${initiative.findingIds.join(", ")}`,
        `- Needs: ${needs(initiative).join(", ") || "no other initiative"}`,
        ...(optionOf(initiative).length > 0
            ? [
                  `- One of the options of conflict ${optionOf(initiative).join(", ")}: selecting it is deciding the conflict`,
              ]
            : []),
        `- Risks: ${prose(initiative.risks.join("; ")) || "none named"}`,
        ...initiative.alternatives.map(
            (alternative) =>
                `- Alternative: ${prose(alternative.option)}. ${prose(alternative.tradeoff)}`
        ),
        ...initiative.prevention.map(
            ({ kind, proposal }) =>
                `- Prevention proposed (${kind}; not part of the work packages): ${prose(proposal)}`
        ),
        "",
        ...table(
            [
                "Work package",
                "Order",
                "Answers",
                "May change",
                "Depends on",
                "Must hold",
                "In flight",
            ],
            plan.workPackages
                .filter(({ initiativeId }) => initiativeId === initiative.id)
                .map((wp) => [
                    `${wp.id}: ${cell(wp.title)}`,
                    order.get(wp.id) ?? "",
                    wp.findingIds.join(", "),
                    cell(wp.paths.join(", ")),
                    wp.dependsOn.join(", ") || "nothing",
                    cell(wp.acceptanceCriteria.join("; ")),
                    cell(
                        collisions(flying, wp.paths)
                            .map(({ name, paths }) => `${cell(name)} (${paths.length} files)`)
                            .join(", ") || "nothing"
                    ),
                ])
        ),
    ];
    const group = (title, lead, initiatives) =>
        initiatives.length === 0
            ? []
            : [`## ${title}`, "", lead, "", ...initiatives.flatMap(section)];
    return [
        `# Refactoring audit ${audit.id}: plan version ${plan.planVersion}`,
        "",
        "Generated from `plan.json`. Do not edit: the digest command writes it.",
        "",
        `- Branch \`${state.repository.branch}\`, base commit \`${state.repository.baseCommit}\``,
        `- Put forward for approval: ${[...selected].join(", ")} (digest \`${digest}\`)`,
        `- Another selection: the digest command with \`--select <id,id>\`. A selection must hold every initiative its own need, and at most one option of a conflict`,
        "",
        ...(conflicts.length > 0
            ? [
                  "## Conflicts",
                  "",
                  "Findings whose recommendations cannot both be carried out. Nothing here is decided: none of the options is recommended, and selecting one is the decision.",
                  "",
                  ...conflicts.flatMap((conflict) => [
                      `### ${conflict.id}: ${prose(conflict.summary)}`,
                      "",
                      `- Findings: ${conflict.findingIds.join(", ")}`,
                      ...conflict.options.map(
                          (option) =>
                              `- Option${option.initiativeId ? ` ${option.initiativeId}${selected.has(option.initiativeId) ? " (selected)" : ""}` : " without an initiative"}: ${prose(option.description)}`
                      ),
                      "",
                  ]),
              ]
            : []),
        ...group(
            "Recommended",
            "What the architect recommends: the benefit clearly outweighs the risk. Put forward when no selection is named.",
            plan.initiatives.filter((initiative) => initiative.recommended)
        ),
        ...group(
            "Optional",
            "Worth considering, not recommended outright; the options of a conflict are always here.",
            plan.initiatives.filter((initiative) => !initiative.recommended)
        ),
        ...(merges.length > 0
            ? [
                  "## Merged findings",
                  "",
                  "One cause that was found more than once. The plan holds the finding that was kept.",
                  "",
                  ...table(
                      ["Kept", "Merged into it", "Reason"],
                      merges.map((merge) => [
                          merge.into,
                          merge.findingIds.join(", "),
                          cell(merge.reason),
                      ])
                  ),
              ]
            : []),
        ...(distinct.length > 0
            ? [
                  "## Same code, kept apart",
                  "",
                  ...distinct.map(
                      (entry) => `- ${entry.findingIds.join(", ")}: ${prose(entry.reason)}`
                  ),
                  "",
              ]
            : []),
        ...(plan.deferred.length > 0
            ? [
                  "## Deferred",
                  "",
                  ...plan.deferred.map((d) => `- ${d.findingId}: ${prose(d.reason)}`),
                  "",
              ]
            : []),
    ].join("\n");
}
