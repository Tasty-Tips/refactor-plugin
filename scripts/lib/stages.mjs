/**
 * The audit's state machine. `inspect` looks at the open audit's artifacts and answers two
 * questions for the stage it is at: what still blocks the stage's gate, and what to do next
 * (a CLI command to run, or an agent to start with a prepared brief). `advance` moves to the
 * next stage only when nothing blocks. Every answer is computed from files, git and the read
 * log, never from what an agent said it did, so a resumed session needs nothing else.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { laneBrief, survey } from "./ahead.mjs";
import { approvalProblems, outside, readPlan, some } from "./approval.mjs";
import { fingerprintOf, readBacklog } from "./backlog.mjs";
import { regressions } from "./checks.mjs";
import { candidatePairs } from "./consolidation.mjs";
import { reconcile } from "./coverage.mjs";
import {
    changeHash,
    commitMessage,
    droppedPackages,
    overruleFor,
    readDecisions,
} from "./decisions.mjs";
import {
    MAX_FAILURES,
    criteriaOutsidePaths,
    failuresOf,
    judgePackageDecision,
    judgePlanDecision,
    mustDrop,
    overruleBars,
    packageDecisionFile,
    planDecisionFile,
    verificationProblems,
    wholePlanHash,
} from "./delegation.mjs";
import { RECONNAISSANCE, evidenceFile, reconnaissanceFile } from "./evidence.mjs";
import {
    changedPaths,
    currentBranch,
    diffNames,
    isAncestor,
    trackedFiles,
    workingDiff,
} from "./git.mjs";
import { grantOf } from "./grants.mjs";
import { canonicalJson } from "./hashing.mjs";
import {
    DEFAULT_WAVE_SIZE,
    appliesTo,
    buildInventory,
    catalogueOf,
    cellsOf,
    fileList,
    fileListPath,
    isReportOnly,
    planAssignments,
    rulesHash,
} from "./inventory.mjs";
import { underPath } from "./paths.mjs";
import { duplicates, planProblems } from "./plan.mjs";
import { plain } from "./markdown.mjs";
import { PLUGIN_ROOT, pluginVersion } from "./plugin-info.mjs";
import { Problems, STAGES, artifactRoot, readArtifact, saveState } from "./project.mjs";
import { lastWriter, logDamage, readLog, readsOf } from "./readlog.mjs";
import { loadRequest, requestFile } from "./requests.mjs";

/** Model and effort per role when the project config names none (D12). */
const DEFAULT_MODELS = {
    specialist: { model: "opus", effort: "high" },
    reviewer: { model: "opus", effort: "high" },
    architect: { model: "opus", effort: "high" },
    implementer: { model: "sonnet", effort: "high" },
    verifier: { model: "opus", effort: "high" },
    decider: { model: "opus", effort: "high" },
};

const CONFIG_KEY = {
    "quality-specialist": "specialist",
    "domain-specialist": "specialist",
    "findings-reviewer": "reviewer",
    "refactoring-architect": "architect",
    "refactoring-implementer": "implementer",
    "refactoring-verifier": "verifier",
    "refactoring-decider": "decider",
};

/**
 * @typedef {object} Step
 * @property {string} [run] A CLI subcommand to run.
 * @property {string} [agent] A plugin agent to start, as `refactor:<role>`.
 * @property {string} [model]
 * @property {string} [effort]
 * @property {string} [prompt] The agent's brief, to pass on unchanged.
 * @property {string} [note] Something to tell the operator instead.
 */

/**
 * @param {any} context
 * @returns {Promise<string[]>} What is wrong with the reconnaissance documents other than
 *   missing evidence; evidence is only restored from documents that hold.
 */
export async function reconnaissanceDamage(context) {
    return reconnaissanceProblems(context, await loadSurvey(context)).filter(
        (problem) => !problem.startsWith(EVIDENCE_MISSING)
    );
}

/** @returns {Step} */
function agentStep(context, role, lines) {
    const choice = context.config.models?.[CONFIG_KEY[role]] ?? DEFAULT_MODELS[CONFIG_KEY[role]];
    return {
        agent: `refactor:${role}`,
        model: choice.model,
        effort: choice.effort ?? "high",
        // Agent-written text inside a brief stays on its line: the brief is printed between
        // fences and a line break would let it close them
        prompt: lines.map((line) => plain(line)).join("\n"),
    };
}

const schemaPath = (name) => join(PLUGIN_ROOT, "schemas", `${name}.schema.json`);
const redo = (problems) =>
    problems.length === 0
        ? []
        : [
              "Your earlier result is not accepted. Fix exactly these and write the whole file again:",
              ...problems.map((p) => `- ${p}`),
          ];

/** Reads an artifact; a refusal becomes its list of problems. */
async function tryRead(file, schema, label) {
    try {
        return { document: await readArtifact(file, schema, label), problems: [] };
    } catch (error) {
        if (!(error instanceof Problems)) throw error;
        return { document: null, problems: error.problems };
    }
}

/**
 * Who wrote an artifact and what that agent must not have seen.
 *
 * @returns {string[]} Problems.
 */
function provenanceProblems(log, artifact, role, forbidden) {
    const writer = lastWriter(log, artifact);
    if (writer?.role !== role) {
        return [
            `${artifact}: must be written by a ${role} agent (the read log shows: ${
                writer?.role ??
                "no agent. If an agent did write it, the plugin's hooks were off in that session and nothing it did is on record: start the session with the plugin enabled and have it written again"
            })`,
        ];
    }
    return [...readsOf(log, [writer.agent])]
        .filter(forbidden)
        .map((path) => `${artifact}: its author opened ${path}, which it must not see`);
}

/** The audit's preflight record, as far as it is valid. */
const loadPreflight = (context) =>
    tryRead(
        join(context.audit.dir, "preflight.json"),
        "preflight",
        `${context.audit.rel}/preflight.json`
    );

/**
 * What holds at every stage: the audit is resumed on the same plugin, config, branch and
 * history, and its preflight record is the one it started with.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @returns {Promise<string[]>}
 */
export async function commonProblems(context) {
    const { root, audit, state, config, configHash } = context;
    const problems = [];
    if (state.pluginVersion !== pluginVersion()) {
        problems.push(
            `the audit ran on plugin ${state.pluginVersion}, this is ${pluginVersion()}: resume on the same version`
        );
    }
    if (state.configHash !== configHash)
        problems.push("the project config changed since the audit started");
    const branch = currentBranch(root);
    if (branch !== state.repository.branch)
        problems.push(`the audit runs on branch ${state.repository.branch}, this is ${branch}`);
    if (!isAncestor(root, state.repository.baseCommit)) {
        problems.push("the audit's base commit is no longer in this branch's history");
    } else if (state.analysis || STAGES.indexOf(state.stage) < STAGES.indexOf("implementation")) {
        // An analysis approves nothing: its source stays as it was to the end
        const moved = outside(
            [...diffNames(root, state.repository.baseCommit), ...changedPaths(root)],
            [artifactRoot(config)]
        );
        if (moved.length > 0)
            problems.push(
                `source changed ${state.analysis ? "during the analysis, which changes nothing" : "before any work was approved"}: ${some(moved)}`
            );
    }
    for (const entry of state.workPackages) {
        if (entry.commit && !isAncestor(root, entry.commit))
            problems.push(
                `the commit of work package ${entry.id} is no longer in this branch's history`
            );
    }
    // The read log is what "who wrote this, and what had they seen" rests on
    problems.push(...(await logDamage(audit.dir)));
    const preflight = await loadPreflight(context);
    problems.push(...preflight.problems);
    if (preflight.document) {
        const { document } = preflight;
        const label = `${audit.rel}/preflight.json`;
        if (document.auditId !== audit.id) problems.push(`${label} belongs to another audit`);
        if (document.plugin.version !== state.pluginVersion)
            problems.push(`${label} names another plugin version than the audit's state`);
        if (document.repository.baseCommit !== state.repository.baseCommit)
            problems.push(`${label} names another base commit than the audit's state`);
    }
    return problems;
}

/** The inventory, the assignments and the method catalogue, as far as they are valid. */
async function loadSurvey(context) {
    const { audit } = context;
    const inventory = await tryRead(
        join(audit.dir, "inventory.json"),
        "inventory",
        `${audit.rel}/inventory.json`
    );
    const assignments = await tryRead(
        join(audit.dir, "assignments.json"),
        "assignments",
        `${audit.rel}/assignments.json`
    );
    // Where a findings file is follows from the assignment's id. A path the document gives
    // otherwise is not opened: it could name anything, also through a link
    const elsewhere = (assignments.document?.assignments ?? [])
        .filter(({ id, artifact }) => artifact !== `${audit.rel}/discoveries/${id}.findings.json`)
        .map(
            ({ id }) =>
                `${audit.rel}/assignments.json: the artifact of ${id} is not its findings file, so the assignments are not the ones the plugin derives`
        );
    const header = elsewhere.length > 0 ? null : assignments.document;
    return {
        inventory: inventory.document,
        assignments: header?.assignments ?? null,
        header,
        catalogue: await catalogueOf(context.state),
        problems: [...inventory.problems, ...assignments.problems, ...elsewhere],
    };
}

const EVIDENCE_MISSING = "reconnaissance evidence is missing";

/**
 * What earlier audits of the repository made of the code the accepted findings cite, from
 * the backlog: ids, states and commits only, never text an earlier audit's agents wrote.
 *
 * @returns {Promise<string[]>} One entry per finding the backlog knows from another audit.
 */
async function earlierDecisions(context, findings) {
    let backlog;
    try {
        backlog = await readBacklog(context);
    } catch (error) {
        if (!(error instanceof Problems)) throw error;
        return [];
    }
    const items = new Map(backlog.items.map((item) => [item.fingerprint, item]));
    const lines = [];
    for (const finding of findings) {
        const item = items.get(fingerprintOf(finding).fingerprint);
        const earlier = item?.sources.filter(({ auditId }) => auditId !== context.audit.id) ?? [];
        if (earlier.length > 0) {
            const last = earlier.at(-1);
            lines.push(
                `${finding.id} is backlog item ${item.id} (${last.status} in audit ${last.auditId}${last.resolvedIn ? `, then fixed in commit ${last.resolvedIn.slice(0, 10)}` : ""})`
            );
        }
    }
    return lines;
}

/**
 * The inventory is what git and the config give, and the assignments are what the plugin
 * derives from it: both are written by the CLI, so anything else is a document that was
 * changed afterwards.
 */
function reconnaissanceProblems(context, survey) {
    const problems = derivedProblems(context, survey);
    const { inventory } = survey;
    const own = problems.filter((problem) => !problem.startsWith(EVIDENCE_MISSING));
    if (own.length === 0 || !inventory.rulesHash || inventory.rulesHash === rulesHash())
        return problems;
    // The documents were derived by other rules than this plugin's now are: that is the one
    // cause of whatever the comparisons found, and the one thing said
    return [
        `the plugin's method catalogue or inventory rules changed since the inventory was taken (its files changed under version ${context.state.pluginVersion}), and the audit's inventory or assignments are no longer what they give: ${
            context.state.stage === "reconnaissance"
                ? "the inventory command writes them again by the rules as they are now"
                : "put the plugin's files back as they were when the audit started, or give the audit up"
        }`,
    ];
}

/** The inventory and the assignments against what the plugin derives now. */
function derivedProblems(context, { inventory, assignments, header, catalogue }) {
    const { root, config, audit, state } = context;
    const problems = [];
    for (const [name, document] of [
        ["inventory.json", inventory],
        ["assignments.json", header],
    ]) {
        if (document.auditId !== audit.id) problems.push(`${name} belongs to another audit`);
        if (document.baseCommit !== state.repository.baseCommit)
            problems.push(`${name} was taken at another commit`);
    }
    // Until work is approved the source cannot change, so the inventory must still be what
    // git lists. From implementation on, work packages add and remove files by design.
    if (STAGES.indexOf(state.stage) < STAGES.indexOf("implementation")) {
        let real;
        try {
            real = buildInventory(root, config, state.scope, catalogue.technologies);
        } catch (error) {
            if (!(error instanceof Problems)) throw error;
            return [...problems, ...error.problems];
        }
        const listed = new Set(inventory.files.map(({ path }) => path));
        const now = new Set(real.files.map(({ path }) => path));
        const missing = [...now].filter((path) => !listed.has(path));
        const extra = [...listed].filter((path) => !now.has(path));
        if (missing.length > 0) problems.push(`files missing from the inventory: ${some(missing)}`);
        if (extra.length > 0)
            problems.push(`the inventory lists files git does not: ${some(extra)}`);
        if (
            missing.length === 0 &&
            extra.length === 0 &&
            canonicalJson(real) !==
                canonicalJson({ files: inventory.files, excluded: inventory.excluded })
        ) {
            problems.push(
                "the inventory is not what the repository and the config give (a category, a size or an exclusion differs)"
            );
        }
    }
    if (
        canonicalJson(assignments) !==
        canonicalJson(planAssignments(inventory, catalogue, config, audit.rel))
    ) {
        problems.push(
            "the assignments are not the ones the plugin derives from the inventory and the method catalogue"
        );
    }
    // Independent of how the assignments were made: no file a method applies to is left over
    const unassigned = [];
    for (const file of inventory.files) {
        for (const { name } of catalogue.methods) {
            if (!appliesTo(catalogue, name, file)) continue;
            const held = assignments.some(
                (assignment) =>
                    assignment.methods.includes(name) &&
                    assignment.scope.some((prefix) => underPath(file.path, prefix))
            );
            if (!held) unassigned.push(`${file.path} (${name})`);
        }
    }
    if (unassigned.length > 0) problems.push(`files in no assignment: ${some(unassigned)}`);
    for (const assignment of assignments) {
        const rel = fileListPath(audit.rel, assignment.id);
        let text = null;
        try {
            text = readFileSync(join(root, rel), "utf8");
        } catch {
            // Missing: reported below
        }
        if (text !== fileList(inventory, assignment, catalogue))
            problems.push(`${rel} is not the file list of assignment ${assignment.id}`);
    }
    const absent = RECONNAISSANCE.map((name) => reconnaissanceFile(audit.rel, name)).filter(
        (rel) => !existsSync(join(root, rel))
    );
    if (absent.length > 0) problems.push(`${EVIDENCE_MISSING}: ${some(absent)}`);
    return problems;
}

/**
 * Every assignment's findings file, judged.
 *
 * @returns {Promise<{ byAssignment: Map<string, { document: any, problems: string[], unserved: boolean }>, problems: string[] }>}
 */
async function loadDiscovery(context, survey, log) {
    const { root, audit } = context;
    const byAssignment = new Map();
    const inAudit = (path, artifact) =>
        (underPath(path, `${audit.rel}/discoveries`) && path !== artifact) ||
        underPath(path, `${audit.rel}/reviews`) ||
        path === `${audit.rel}/plan.json`;
    const allIds = [];
    for (const assignment of survey.assignments) {
        const { artifact } = assignment;
        const { document, problems } = await tryRead(join(root, artifact), "findings", artifact);
        let unserved = false;
        if (document) {
            if (document.auditId !== audit.id)
                problems.push(`${artifact}: auditId is not ${audit.id}`);
            if (document.assignmentId !== assignment.id)
                problems.push(`${artifact}: assignmentId is not ${assignment.id}`);
            for (const finding of document.findings) {
                allIds.push(finding.id);
                if (!finding.id.startsWith(`${assignment.id}-`))
                    problems.push(
                        `${artifact}: finding id ${finding.id} must start with ${assignment.id}-`
                    );
                if (!assignment.methods.includes(finding.method))
                    problems.push(
                        `${artifact}: finding ${finding.id} names a method this assignment does not have`
                    );
                else if (
                    finding.type !== "report-only" &&
                    isReportOnly(survey.catalogue, finding.method)
                )
                    problems.push(
                        `${artifact}: finding ${finding.id} is of type ${finding.type}; every finding of ${finding.method} is report-only, with a severity`
                    );
            }
            for (const id of duplicates(document.evidenceRequests.map((r) => r.id)))
                problems.push(`${artifact}: evidence request ${id} occurs twice`);
            for (const request of document.evidenceRequests) {
                if (!existsSync(join(root, evidenceFile(audit.rel, assignment.id, request.id)))) {
                    unserved = true;
                    problems.push(`${artifact}: evidence request ${request.id} is not served yet`);
                }
            }
            if (document.status !== "complete")
                problems.push(`${artifact}: status is ${document.status}, not complete`);
            problems.push(
                ...provenanceProblems(log, artifact, assignment.role, (path) =>
                    inAudit(path, artifact)
                )
            );
        }
        byAssignment.set(assignment.id, { document, problems, unserved });
    }
    const problems = [...byAssignment.values()].flatMap((entry) => entry.problems);
    for (const id of duplicates(allIds)) problems.push(`finding ${id} occurs twice`);
    if (problems.length === 0) {
        const findings = new Map([...byAssignment].map(([id, entry]) => [id, entry.document]));
        const { unaccounted, leftOut } = reconcile(
            survey.inventory,
            survey.assignments,
            survey.catalogue,
            findings,
            log
        );
        if (unaccounted.length > 0)
            problems.push(`coverage does not account for: ${some(unaccounted)}`);
        // Told to the specialist whose assignment it is, so the stage has a next step
        for (const [id, cells] of leftOut) {
            byAssignment
                .get(id)
                .problems.push(
                    `your coverage leaves out ${cells.length} file-and-method pairs, among them ${some(cells)}: every file of your file list needs, for each method the list names for it, a coverage entry whose paths include it or an exception`
                );
        }
    }
    return { byAssignment, problems };
}

const reviewFile = (audit, assignmentId) => `${audit.rel}/reviews/${assignmentId}.review.json`;

/**
 * Every assignment's review, judged, and the decision on every finding.
 *
 * @returns {Promise<{ byAssignment: Map<string, string[]>, findings: Map<string, any>, problems: string[] }>}
 */
async function loadReviews(context, survey, discovery, log) {
    const { root, audit } = context;
    const byAssignment = new Map();
    const reviewers = new Map();
    const findings = new Map();
    for (const assignment of survey.assignments) {
        const own = discovery.byAssignment.get(assignment.id).document?.findings ?? [];
        if (own.length === 0) continue;
        const artifact = reviewFile(audit, assignment.id);
        const { document, problems } = await tryRead(join(root, artifact), "review", artifact);
        if (document) {
            if (document.auditId !== audit.id)
                problems.push(`${artifact}: auditId is not ${audit.id}`);
            if (document.assignmentId !== assignment.id)
                problems.push(`${artifact}: assignmentId is not ${assignment.id}`);
            const decided = document.decisions.map((d) => d.findingId);
            for (const id of duplicates(decided))
                problems.push(`${artifact}: finding ${id} is decided twice`);
            for (const { id } of own)
                if (!decided.includes(id))
                    problems.push(`${artifact}: no decision on finding ${id}`);
            for (const id of decided)
                if (!own.some((f) => f.id === id))
                    problems.push(
                        `${artifact}: decides ${id}, which is not a finding of this assignment`
                    );
            for (const decision of document.decisions) {
                const finding = own.find((f) => f.id === decision.findingId);
                if (finding)
                    findings.set(finding.id, {
                        ...finding,
                        // A reviewer can take a finding out of what may be planned, never put
                        // one in. The type its author gave stays part of its identity
                        ...(decision.reportOnlySeverity
                            ? {
                                  type: "report-only",
                                  severity: decision.reportOnlySeverity,
                                  reportedAs: finding.type,
                              }
                            : {}),
                        decision: decision.decision,
                        mergeInto: decision.mergeInto,
                        rejectionReason: decision.rejectionReason,
                        rationale: decision.rationale,
                        file: assignment.artifact,
                    });
            }
            problems.push(
                ...provenanceProblems(
                    log,
                    artifact,
                    "findings-reviewer",
                    (path) =>
                        (underPath(path, `${audit.rel}/discoveries`) &&
                            path !== assignment.artifact) ||
                        (underPath(path, `${audit.rel}/reviews`) && path !== artifact) ||
                        path === `${audit.rel}/plan.json`
                )
            );
            // One reviewer, one review: an agent that wrote two has seen two assignments
            const agent = lastWriter(log, artifact)?.agent;
            if (agent && reviewers.has(agent)) {
                problems.push(
                    `${artifact}: written by the agent that also wrote ${reviewers.get(agent)}; every review needs its own reviewer`
                );
            } else if (agent) reviewers.set(agent, artifact);
        }
        byAssignment.set(assignment.id, problems);
    }
    for (const [id, finding] of findings) {
        if (finding.decision !== "merge") continue;
        const target = findings.get(finding.mergeInto);
        // Told to the reviewer whose merge it is, so the stage has a next step
        const { id: owner } = survey.assignments.find(({ artifact }) => artifact === finding.file);
        const problems = byAssignment.get(owner);
        if (
            !target ||
            target.decision !== "accept" ||
            target.file !== finding.file ||
            finding.mergeInto === id
        ) {
            problems.push(
                `finding ${id} is merged into ${finding.mergeInto ?? "nothing"}, which is not an accepted finding of this assignment`
            );
        } else if (finding.type === "report-only" && target.type !== "report-only") {
            problems.push(
                `finding ${id} is report-only and is merged into ${target.id}, which is refactoring: it would be planned. Accept ${id} on its own, or give ${target.id} a reportOnlySeverity`
            );
        } else if (target.type !== finding.type) {
            // The same problem as a report-only one: out of the plan with it
            findings.set(id, {
                ...finding,
                type: target.type,
                severity: target.severity,
                reportedAs: finding.type,
            });
        }
    }
    return { byAssignment, findings, problems: [...byAssignment.values()].flat() };
}

/** @returns {any | undefined} The state's record of a work package. */
export const packageEntry = (state, id) => state.workPackages.find((entry) => entry.id === id);

export const verificationFile = (audit, id) => `${audit.rel}/verifications/${id}.verification.json`;
/** Where the n-th failed verification of a work package is kept once it has sent the package back. */
export const failedVerificationFile = (audit, id, n) =>
    `${audit.rel}/verifications/${id}.failed-${n}.verification.json`;
export const packageEvidence = (audit, id, kind) => `${audit.rel}/evidence/packages/${id}.${kind}`;

/** The first lines of a record of runs: what it is, and the change it holds for. */
export const runsHead = (diffHash) =>
    `Runs the orchestrator did itself and saved; the plugin's CLI did not run them.\nFor the change with diffHash ${diffHash}\n`;

/** The record of runs of a work package, when there is one for the change as it stands. */
function recordedRuns(root, audit, id, diffHash) {
    const file = packageEvidence(audit, id, "runs.txt");
    return existsSync(join(root, file)) &&
        readFileSync(join(root, file), "utf8").startsWith(runsHead(diffHash))
        ? file
        : null;
}

/**
 * @returns {string} The record of a work package's last failed verification, under the name
 *   it has: set aside as `failed-<n>`, or still under its first name when the run that
 *   settled it died before setting it aside.
 */
const failedRecord = (root, audit, id, n) => {
    const aside = failedVerificationFile(audit, id, n);
    return existsSync(join(root, aside)) || !existsSync(join(root, verificationFile(audit, id)))
        ? aside
        : verificationFile(audit, id);
};

/**
 * @returns {Promise<any | null>} The verification that failed a work package, when that is
 *   what failed it last and the record can be read.
 */
export async function failedVerification({ root, audit }, workPackage, entry) {
    if (entry?.failedBy !== "verification") return null;
    const rel = failedRecord(root, audit, workPackage.id, entry.verificationFailures);
    return (await tryRead(join(root, rel), "verification", rel)).document;
}

/**
 * The decision agent's file on the plan, judged.
 *
 * @returns {Promise<{ document: any, problems: string[] }>}
 */
export async function loadPlanDecision(context, plan, log) {
    const { root, audit } = context;
    const rel = planDecisionFile(audit);
    const { document, problems } = await tryRead(join(root, rel), "plan-decision", rel);
    if (document) {
        if (document.auditId !== audit.id) problems.push(`${rel}: auditId is not ${audit.id}`);
        if (document.planHash !== wholePlanHash(context, plan))
            problems.push(`${rel}: it judges another plan than the one that stands (planHash)`);
        else
            problems.push(...judgePlanDecision(plan, document).problems.map((p) => `${rel}: ${p}`));
        problems.push(...provenanceProblems(log, rel, "refactoring-decider", () => false));
    }
    return { document, problems };
}

/** The same for its file on the last failure of a work package. */
export async function loadPackageDecision({ root, audit }, workPackage, entry, log) {
    const rel = packageDecisionFile(audit, workPackage.id, failuresOf(entry));
    const { document, problems } = await tryRead(join(root, rel), "package-decision", rel);
    if (document) {
        if (document.auditId !== audit.id) problems.push(`${rel}: auditId is not ${audit.id}`);
        if (document.workPackageId !== workPackage.id)
            problems.push(`${rel}: workPackageId is not ${workPackage.id}`);
        if (document.diffHash !== entry.failedDiffHash)
            problems.push(`${rel}: it judges another change than the one that failed (diffHash)`);
        problems.push(...provenanceProblems(log, rel, "refactoring-decider", () => false));
    }
    return { document, problems };
}

/** The checks an autonomous audit runs on a work package, for whoever judges what it can show. */
const checksThatRun = (config) =>
    (config.checks?.impacted ?? [])
        .filter(({ needsServices }) => !needsServices)
        .map(({ command }) => command)
        .join("; ") || "none";

/**
 * The judgement on one work package's verification record.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {any} workPackage
 * @param {any} entry
 * @param {any[]} log
 * @param {{ autonomous?: boolean }} [options] In an autonomous audit the record must also say
 *   what the rules for a delegated decision rest on.
 * @returns {Promise<{ document: any, problems: string[] }>}
 */
export async function loadVerification(
    context,
    workPackage,
    entry,
    log,
    { autonomous = false } = {}
) {
    const { root, audit } = context;
    const artifact = verificationFile(audit, workPackage.id);
    const { document, problems } = await tryRead(join(root, artifact), "verification", artifact);
    if (document) {
        if (document.auditId !== audit.id) problems.push(`${artifact}: auditId is not ${audit.id}`);
        if (document.workPackageId !== workPackage.id)
            problems.push(`${artifact}: workPackageId is not ${workPackage.id}`);
        if (document.diffHash !== entry.diffHash)
            problems.push(`${artifact}: it judges another diff than the one checked (diffHash)`);
        if (document.criteria.length !== workPackage.acceptanceCriteria.length) {
            problems.push(
                `${artifact}: ${workPackage.acceptanceCriteria.length} acceptance criteria, ${document.criteria.length} judged`
            );
        }
        if (autonomous)
            problems.push(
                ...verificationProblems(root, document, workingDiff(root, workPackage.paths)).map(
                    (problem) => `${artifact}: ${problem}`
                )
            );
        problems.push(...provenanceProblems(log, artifact, "refactoring-verifier", () => false));
    }
    return { document, problems };
}

/**
 * The implementer's brief for one work package.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {any} active The work package.
 * @param {any} initiative
 * @param {string[]} extra What an earlier attempt left to be done.
 * @param {any} [lane] Set when it is implemented ahead, in this lane.
 */
function implementerStep(context, active, initiative, extra, lane) {
    const { root, audit } = context;
    const at = (rel) => (lane ? join(root, rel) : rel);
    return agentStep(context, "refactoring-implementer", [
        `Audit ${audit.id}, work package ${active.id}: ${active.title}`,
        `Repository root: ${lane ? lane.path : root}`,
        ...(lane
            ? [
                  `That is a worktree of your own, with nothing installed. Other work packages are worked on at the same time elsewhere, ${root} among them: read, search and edit under your own root only, always by absolute path (a search without a path starts elsewhere and is refused). Only the audit's files named below are read, and your file request is written, where they are.`,
              ]
            : []),
        `Initiative ${initiative.id} (${initiative.title}). Design: ${initiative.chosenDesign}`,
        `You may change only: ${active.paths.join(", ")}. Every other edit is refused.`,
        `Acceptance criteria:`,
        ...active.acceptanceCriteria.map((c) => `- ${c}`),
        `The plan is ${at(`${audit.rel}/plan.json`)}; the findings behind this work package: ${active.findingIds.join(", ")} in ${at(`${audit.rel}/discoveries/`)}.`,
        `You cannot delete or move a file yourself. To have files deleted or moved, write ${join(root, requestFile(audit, active.id))} in the format of ${schemaPath("file-request")}, with auditId "${audit.id}" and workPackageId "${active.id}": the orchestrator carries it out after you, inside your paths only. Edit a file before you ask for it to be moved, and never empty a file instead of asking for its deletion. A request names files git tracks or files you wrote in this work package, never a symbolic link or a file git ignores. To withdraw a request that was not accepted, write it again with an empty "operations" list.`,
        `The commit gets the subject "${commitMessage(audit, active)}". Only when a criterion asks the commit message to say more, put that text in "commitBody" of the same request ("operations" may be empty): facts about this change in short lines, no trailers.`,
        ...extra,
        `You have no shell: the orchestrator runs the checks after you. Finish with the list of files you changed.`,
    ]);
}

/**
 * Adds what the lanes call for (`ahead.mjs`) to the steps of the active work package: lanes to
 * begin, agents to start in them, a finished one to take over or wait for. Such steps are
 * marked `ahead`: the audit's own next step does not wait for their agents.
 */
async function withLanes(context, inspected, options) {
    const { state } = context;
    if (inspected.stop) return inspected;
    const lanes = await survey(context, options);
    if (!lanes) return inspected;
    const own = inspected.steps.filter(({ run }) => run !== "package start");
    const starting = own.length < inspected.steps.length;
    const at = (standing) => lanes.lanes.filter((entry) => entry.standing === standing);
    const steps = [];
    if (lanes.open.length > 0 || at("lost").length > 0)
        steps.push({ run: "package ahead", ahead: "begin" });
    for (const { lane, workPackage } of at("new")) {
        const initiative = lanes.plan.initiatives.find((i) => i.id === workPackage.initiativeId);
        steps.push({
            ...implementerStep(context, workPackage, initiative, [], lane),
            ahead: lane.id,
            file: laneBrief(lane),
        });
    }
    // A step of the plan's order only when there is something to start: a lane that has
    // finished, or a work package that is done in the audit's own tree
    if (starting && (state.activeWorkPackage || at("finished").length > 0 || lanes.here))
        steps.push({ run: "package start" });
    else if (starting && lanes.lanes.length > 0) steps.push({ run: "package wait", ahead: "wait" });
    else if (starting && lanes.open.length === 0) steps.push({ run: "package start" });
    return { ...inspected, steps: [...steps, ...own] };
}

/**
 * @param {import("./project.mjs").AuditContext} context An open audit.
 * @param {{ home?: string, session?: string, now?: Date }} [options]
 * @returns {Promise<{ problems: string[], steps: Step[], next: string, grant: any, stop?: { code: string, reason: string } }>}
 *   What blocks the current stage's gate, what to do about it, and the stage `advance` would
 *   move to. `grant` is the operator's grant of autonomous mode; `stop` is set when an audit
 *   that runs under one cannot go on without the operator.
 */
export async function inspect(context, options = {}) {
    return withLanes(context, await inspectStage(context, options), options);
}

async function inspectStage(context, { home } = {}) {
    const { root, audit, state } = context;
    const { stage } = state;
    const problems = await commonProblems(context);
    const steps = [];
    const grant = await grantOf(context, { home });
    const autonomous = grant.holds;
    let stop =
        autonomous && problems.length > 0
            ? { code: "audit-invalid", reason: problems.join("; ") }
            : undefined;
    const waveSize = context.config.waveSize ?? DEFAULT_WAVE_SIZE;
    /** At most a wave of agents at a time: the rest is named, and comes up when these are done. */
    const inWaves = (agents, what) => {
        steps.push(...agents.slice(0, waveSize).map(({ step }) => step));
        if (agents.length > waveSize) {
            const waiting = agents.slice(waveSize).map(({ id }) => id);
            steps.push({
                note: `${waiting.length} more ${what} wait for the next wave (${some(waiting)}): start only the agents listed, then look at the status again`,
            });
        }
    };
    const result = (next) => ({
        problems,
        steps: problems.length === 0 ? [{ run: "advance" }] : steps,
        next,
        grant,
        ...(stop ? { stop } : {}),
    });
    if (stage === "preflight") return result("reconnaissance");

    const survey = await loadSurvey(context);
    if (!survey.inventory || !survey.assignments) {
        problems.push(...survey.problems);
        steps.push(
            stage === "reconnaissance"
                ? { run: "inventory" }
                : { note: "the inventory is damaged: the audit cannot continue" }
        );
        return result("discovery");
    }
    const inventoryProblems = reconnaissanceProblems(context, survey);
    problems.push(...inventoryProblems);
    if (stage === "reconnaissance") {
        if (inventoryProblems.length > 0) steps.push({ run: "inventory" });
        return result("discovery");
    }
    // Evidence that was deleted after its stage is computed again: it is derived from the
    // base commit and the inventory, so it is the same evidence. Only when nothing else is
    // wrong: evidence derived from a damaged inventory would outlive the repair
    if (
        inventoryProblems.length > 0 &&
        inventoryProblems.every((problem) => problem.startsWith(EVIDENCE_MISSING))
    )
        steps.push({ run: "inventory" });

    const log = readLog(audit.dir);
    const discovery = await loadDiscovery(context, survey, log);
    problems.push(...discovery.problems);
    if (stage === "discovery") {
        if ([...discovery.byAssignment.values()].some((entry) => entry.unserved))
            steps.push({ run: "evidence" });
        const agents = [];
        for (const assignment of survey.assignments) {
            const entry = discovery.byAssignment.get(assignment.id);
            const open = entry.problems.filter((problem) => !problem.includes("is not served yet"));
            if (open.length === 0 || (entry.unserved && entry.document)) continue;
            const served = (entry.document?.evidenceRequests ?? []).map((r) =>
                evidenceFile(audit.rel, assignment.id, r.id)
            );
            const step = agentStep(context, assignment.role, [
                `Audit ${audit.id}, assignment ${assignment.id} (${assignment.kind}, ${cellsOf(survey.inventory, assignment, survey.catalogue).length} files).`,
                `Repository root: ${root}`,
                `Your files: ${fileListPath(audit.rel, assignment.id)}. One line per file: its path, what it is, its length and the methods that apply to it. Account for every file in it under each method the line names; no other file is yours.`,
                `Methods, read each in full before you start: ${assignment.methods.map((m) => join(PLUGIN_ROOT, "methods", `${m}.md`)).join(", ")}`,
                ...(context.config.conventions?.length > 0
                    ? [
                          `Conventions this repository states, to read before you judge anything against a convention (they are not yours to cover): ${context.config.conventions.join(", ")}`,
                      ]
                    : [
                          "This repository names no convention file: a convention is only what the clear majority of the code does.",
                      ]),
                `Shared evidence from the repository's history, computed for this audit (open it with Read when a method calls for it): ${RECONNAISSANCE.map((name) => `${name} in ${reconnaissanceFile(audit.rel, name)}`).join("; ")}`,
                `Result: write ${join(root, assignment.artifact)} in the format of ${schemaPath("findings")}, with auditId "${audit.id}", assignmentId "${assignment.id}" and finding ids ${assignment.id}-F1, ${assignment.id}-F2, ...`,
                ...(served.length > 0
                    ? [`Evidence served for your requests: ${served.join(", ")}`]
                    : []),
                ...redo(existsSync(join(root, assignment.artifact)) ? open : []),
            ]);
            agents.push({ id: assignment.id, step });
        }
        inWaves(agents, "assignments");
        if (problems.length > 0 && steps.length === 0)
            steps.push({ note: "the coverage does not reconcile: see above" });
        return result(state.analysis ? "close" : "review");
    }

    if (state.analysis) {
        // Discovery only: nothing is reviewed, planned or changed, so the close needs the
        // report and nothing else
        if (!existsSync(join(audit.dir, "report.md"))) {
            problems.push("the report is missing");
            steps.push({ run: "report" });
        }
        return result("closed");
    }

    const reviews = await loadReviews(context, survey, discovery, log);
    problems.push(...reviews.problems);
    if (stage === "review") {
        const agents = [];
        for (const assignment of survey.assignments) {
            const own = reviews.byAssignment.get(assignment.id);
            if (!own || own.length === 0) continue;
            const ids = discovery.byAssignment
                .get(assignment.id)
                .document.findings.map((f) => f.id);
            const artifact = reviewFile(audit, assignment.id);
            agents.push({
                id: assignment.id,
                step: agentStep(context, "findings-reviewer", [
                    `Audit ${audit.id}, review of the findings of assignment ${assignment.id}.`,
                    `Repository root: ${root}`,
                    `Findings to review: ${assignment.artifact}. It is the only file under ${audit.rel}/discoveries/ or ${audit.rel}/reviews/ you may open (evidence served to the specialist: ${
                        discovery.byAssignment
                            .get(assignment.id)
                            .document.evidenceRequests.map((r) =>
                                evidenceFile(audit.rel, assignment.id, r.id)
                            )
                            .join(", ") || "none"
                    }; open it with Read, a search of the audit folder is refused).`,
                    `Result: write ${join(root, artifact)} in the format of ${schemaPath("review")}, with auditId "${audit.id}", assignmentId "${assignment.id}" and exactly one decision for each of: ${ids.join(", ")}`,
                    ...redo(existsSync(join(root, artifact)) ? own : []),
                ]),
            });
        }
        inWaves(agents, "reviews");
        return result("consolidation");
    }

    const plannable = [...reviews.findings.values()].filter(
        (f) => f.decision === "accept" && f.type === "refactoring"
    );
    const planRead = await tryRead(join(audit.dir, "plan.json"), "plan", `${audit.rel}/plan.json`);
    const noPlanNeeded = plannable.length === 0 && !existsSync(join(audit.dir, "plan.json"));
    const plan = planRead.document;
    const planOwn = noPlanNeeded ? [] : [...planRead.problems];
    if (plan) {
        if (plan.auditId !== audit.id)
            planOwn.push(`${audit.rel}/plan.json: auditId is not ${audit.id}`);
        planOwn.push(
            ...planProblems(plan, reviews.findings, artifactRoot(context.config)).map(
                (p) => `${audit.rel}/plan.json: ${p}`
            )
        );
        planOwn.push(
            ...provenanceProblems(
                log,
                `${audit.rel}/plan.json`,
                "refactoring-architect",
                () => false
            )
        );
        // A criterion that needs a file the work package may not change would fail its
        // verification for good, after the work is done
        if (stage === "consolidation")
            planOwn.push(
                ...criteriaOutsidePaths(plan, trackedFiles(root)).map(
                    ({ id, path }) =>
                        `${audit.rel}/plan.json: a criterion of work package ${id} names ${path}, which is outside its paths: add it to paths if the change needs it, list it in readOnlyPaths if it is only read, or narrow the criterion`
                )
            );
    }
    // A declined plan is not going to be carried out: what is wrong with it blocks nothing
    if (!state.declined) problems.push(...planOwn);
    // Nothing to approve: no plan was needed, the plan holds no initiative, or the operator
    // declined it as a whole
    const nothingPlanned =
        noPlanNeeded || (plan && plan.initiatives.length === 0) || Boolean(state.declined);
    if (stage === "consolidation") {
        if (planOwn.length > 0) {
            const accepted = [...reviews.findings.values()].filter((f) => f.decision === "accept");
            const reportOnly = accepted.filter((f) => f.type !== "refactoring");
            const pairs = candidatePairs(reviews.findings);
            const earlier = await earlierDecisions(context, accepted);
            steps.push(
                agentStep(context, "refactoring-architect", [
                    `Audit ${audit.id}, consolidation and plan.`,
                    `Repository root: ${root}`,
                    `Findings: ${survey.assignments.map((a) => a.artifact).join(", ")}. Their reviews: ${[...reviews.byAssignment.keys()].map((id) => reviewFile(audit, id)).join(", ") || "none"}. Open them with Read; a search does not look inside the audit folder.`,
                    `Accepted refactoring findings, the only ones a plan may hold: ${plannable.map((f) => `${f.id} (${plain(f.title)})`).join("; ")}`,
                    ...(reportOnly.length > 0
                        ? [
                              `Accepted report-only findings (never in an initiative or a work package; consolidation may still merge them with each other or name them): ${reportOnly.map((f) => `${f.id} (${f.severity}: ${plain(f.title)})`).join("; ")}`,
                          ]
                        : []),
                    pairs.length > 0
                        ? `Findings that cite the same code. \`consolidation\` must say of each pair whether it is a merge, a conflict or distinct: ${pairs.map(({ ids, anchor }) => `${ids[0]} and ${ids[1]} (${anchor})`).join("; ")}`
                        : "No two accepted findings cite the same symbol of the same file. Look all the same for one cause under two descriptions and for recommendations that exclude each other: findings of different assignments were never compared.",
                    ...(earlier.length > 0
                        ? [
                              `Earlier audits of this repository met the same code: ${earlier.join("; ")}. That is history, not a decision: judge each finding as it stands now.`,
                          ]
                        : []),
                    ...(autonomous
                        ? [
                              `This audit runs without a person. A verifier without a shell judges each criterion from the diff, the code and these checks alone: ${checksThatRun(context.config)}. Write no criterion that needs another run, a service, a browser or a device, none that needs a change outside the package's paths, and none wider than the finding it answers. A file a criterion names and the package does not change goes into readOnlyPaths. Where tests are removed or moved, a criterion names the test that keeps each guarantee.`,
                          ]
                        : []),
                    `Result: write ${join(audit.dir, "plan.json")} in the format of ${schemaPath("plan")}, with auditId "${audit.id}", planVersion ${(plan?.planVersion ?? 0) + 1}, initiative ids I1, I2, ... and work package ids WP1, WP2, ...`,
                    ...redo(existsSync(join(audit.dir, "plan.json")) ? planOwn : []),
                ])
            );
        }
        return result("approval");
    }

    if (stage === "approval") {
        if (nothingPlanned) return result("close");
        const approval = await approvalProblems(context, { home });
        if (approval.problems.length > 0 && problems.length === 0 && autonomous) {
            const decision = await loadPlanDecision(context, plan, log);
            if (decision.problems.length > 0) {
                const hints = criteriaOutsidePaths(plan, trackedFiles(root));
                steps.push(
                    agentStep(context, "refactoring-decider", [
                        `Audit ${audit.id}, decision on the plan. The operator granted this audit autonomous mode: you decide in their place, and it is recorded as decided by delegation.`,
                        `Repository root: ${root}`,
                        `The plan: ${audit.rel}/plan.json. The findings behind it: ${audit.rel}/discoveries/, their reviews: ${audit.rel}/reviews/ (open them with Read; a search does not look inside the audit folder).`,
                        `Decide on each of these work packages: ${plan.workPackages.map(({ id }) => id).join(", ")}`,
                        `Settle each of these conflicts: ${plan.consolidation.conflicts.map(({ id }) => id).join(", ") || "none"}`,
                        `The checks that run on every work package, the only ones a criterion can rest on: ${checksThatRun(context.config)}`,
                        ...(hints.length > 0
                            ? [
                                  `Criteria that name files outside their package's paths: ${hints.map(({ id, path }) => `${id}: ${path}`).join("; ")}`,
                              ]
                            : []),
                        `Result: write ${join(root, planDecisionFile(audit))} in the format of ${schemaPath("plan-decision")}, with auditId "${audit.id}" and planHash "${wholePlanHash(context, plan)}"`,
                        ...redo(
                            existsSync(join(root, planDecisionFile(audit))) ? decision.problems : []
                        ),
                    ])
                );
            }
            steps.push({ run: "decide" });
        } else if (approval.problems.length > 0 && problems.length === 0) {
            steps.push(
                { run: "digest" },
                {
                    note: "present the plan as the digest command prints it and stop: only the operator can approve, by typing the command it names. A conflict the plan lists is the operator's to resolve, by naming a selection. The operator can also decline the whole plan, by typing /refactor:drop plan <reason>: the audit then closes with its findings in the backlog and nothing changed",
                }
            );
        }
        problems.push(...approval.problems);
        return result("implementation");
    }

    const approval = nothingPlanned
        ? { problems: [], workPackages: [] }
        : await approvalProblems(context, { home });
    problems.push(...approval.problems);
    if (autonomous && !stop && approval.problems.length > 0)
        stop = { code: "approval-void", reason: approval.problems.join("; ") };
    const active = approval.workPackages.find((wp) => wp.id === state.activeWorkPackage);
    const entry = active ? packageEntry(state, active.id) : undefined;
    // What the operator decided since the approval: work packages given up, and verifiers
    // overruled
    const decided = nothingPlanned
        ? { decisions: [], problems: [] }
        : await readDecisions(context, { home, record: approval.record });
    problems.push(...decided.problems);
    const { decisions } = decided;
    const dropped = droppedPackages(approval.workPackages, decisions, state);
    const statusOf = (id) => packageEntry(state, id)?.status;
    const pending = approval.workPackages.filter(
        (wp) => !["verified", "dropped"].includes(statusOf(wp.id)) && !dropped.has(wp.id)
    );
    const unrecorded = [...dropped.keys()].filter((id) => statusOf(id) !== "dropped");
    // Only a recorded decision gives approved work up: a drop in the state that none stands
    // behind is not one
    const undecided = state.workPackages
        .filter(({ id, status }) => status === "dropped" && !dropped.has(id))
        .map(({ id }) => id);
    if (undecided.length > 0 && decided.problems.length === 0) {
        problems.push(
            `work package ${undecided.join(", ")} is marked as dropped, and the decisions on record hold no drop of it`
        );
    }
    const changed = outside(changedPaths(root), [artifactRoot(context.config)]);
    const stray = outside(changed, active ? active.paths : []);
    if (stray.length > 0) {
        problems.push(`changes outside the active work package: ${some(stray)}`);
        // Nobody's to undo without a person: they are not the implementer's
        if (autonomous && !stop)
            stop = {
                code: "stray-changes",
                reason: `the working tree holds changes no work package made: ${some(stray)}`,
            };
    }
    if (unrecorded.length > 0) {
        problems.push(
            `${dropped.delegated.has(unrecorded[0]) ? "a delegated decision" : "the operator"} dropped ${unrecorded.join(", ")}${unrecorded.length > 1 ? " (a dropped work package takes those that depend on it with it)" : ""}: not set aside yet`
        );
        if (stage !== "close" && approval.problems.length === 0) {
            steps.push({ run: "package drop" });
            return result(stage === "verification" ? "implementation" : "verification");
        }
    }

    const failures = failuresOf(entry);
    const overruledNow =
        entry?.failedDiffHash !== undefined &&
        overruleFor(decisions, active.id, entry.failedDiffHash) !== undefined;
    if (autonomous && active && stage !== "close" && !overruledNow) {
        const rule = mustDrop(
            entry,
            await failedVerification(context, active, entry),
            state.autonomous?.grantedAt === grant.record.grantedAt
                ? state.autonomous.giveUp
                : undefined
        );
        if (rule) {
            problems.push(`work package ${active.id} is to be given up: ${rule}`);
            steps.push({ run: "decide" });
            return result("verification");
        }
    }

    if (stage === "implementation") {
        if (state.activeWorkPackage && !active)
            problems.push(
                `the active work package ${state.activeWorkPackage} is not an approved one`
            );
        if (active && entry?.landing) {
            problems.push(`the files of work package ${active.id} are not taken over yet`);
            steps.push({ run: "package start" });
        } else if (!state.activeWorkPackage) {
            // Every approved work package is verified, or was given up by the operator
            if (pending.length === 0 && approval.problems.length === 0) return result("close");
            problems.push("no work package is active");
            if (approval.problems.length === 0) steps.push({ run: "package start" });
        } else if (active && entry?.status === "implemented") {
            if (changeHash(workingDiff(root, active.paths), entry.commitBody) !== entry.diffHash) {
                problems.push(`work package ${active.id} changed after it was checked`);
                steps.push({ run: "package check" });
            }
        } else if (active) {
            problems.push(`work package ${active.id} is not implemented and checked yet`);
            // The change a verifier or a check failed is still there until the implementer has revised it
            const request = await loadRequest(context, active, log);
            const current = changeHash(
                workingDiff(root, active.paths),
                request.commitBody ?? entry?.commitBody
            );
            const failed = entry?.failedDiffHash !== undefined && current === entry.failedDiffHash;
            const overruled =
                failed &&
                entry.failedBy === "verification" &&
                overruleFor(decisions, active.id, current) !== undefined;
            problems.push(...request.problems);
            const failure =
                entry?.failedBy === "checks"
                    ? `the repository's checks, which passed before the audit, fail on it: read ${packageEvidence(audit, active.id, "checks.txt")} and fix the cause inside your paths. If the cause is not in your change and cannot be fixed inside your paths, change nothing and say so`
                    : `an independent verification failed it: read ${failedRecord(root, audit, active.id, entry?.verificationFailures)} and fix exactly what it names`;
            const ready = changed.length > stray.length || request.exists;
            // In an autonomous audit every failed verification is decided on: another
            // attempt, an overrule, or the end of the work package
            if (
                autonomous &&
                failed &&
                entry.failedBy === "verification" &&
                !overruled &&
                entry.retry?.failure !== failures
            ) {
                const decision = await loadPackageDecision(context, active, entry, log);
                const verification = await failedVerification(context, active, entry);
                const bars = overruleBars(entry, verification, workingDiff(root, active.paths));
                const file = packageDecisionFile(audit, active.id, failures);
                const refusals =
                    decision.document && decision.problems.length === 0
                        ? judgePackageDecision(decision.document, {
                              entry,
                              verification,
                              diff: workingDiff(root, active.paths),
                          })
                        : decision.problems;
                if (refusals.length > 0)
                    steps.push(
                        agentStep(context, "refactoring-decider", [
                            `Audit ${audit.id}, decision on work package ${active.id} after failure ${failures} of at most ${MAX_FAILURES}: ${active.title}. The operator granted this audit autonomous mode: you decide in their place, and it is recorded as decided by delegation.`,
                            `Repository root: ${root}`,
                            `The change: ${packageEvidence(audit, active.id, "diff")} (diffHash "${entry.failedDiffHash}"). The checks: ${packageEvidence(audit, active.id, "checks.txt")}. The verification that failed it: ${failedRecord(root, audit, active.id, entry.verificationFailures)}. The plan: ${audit.rel}/plan.json.`,
                            `The work package may change only: ${active.paths.join(", ")}`,
                            `Acceptance criteria:`,
                            ...active.acceptanceCriteria.map((c) => `- ${c}`),
                            `Work packages that are dropped with it: ${
                                [
                                    ...droppedPackages(approval.workPackages, [
                                        { kind: "drop", workPackageId: active.id, reason: "-" },
                                    ]).keys(),
                                ]
                                    .filter((id) => id !== active.id)
                                    .join(", ") || "none"
                            }`,
                            `retry is ${failures >= MAX_FAILURES ? "not possible: the maximum of attempts is reached" : "possible when a change inside its paths can meet every criterion"}.`,
                            `overrule is ${bars.length > 0 ? `not possible: ${bars.join("; ")}` : "possible when the failure is about wording, scope or a small leftover"}.`,
                            `Result: write ${join(root, file)} in the format of ${schemaPath("package-decision")}, with auditId "${audit.id}", workPackageId "${active.id}" and that diffHash`,
                            ...redo(existsSync(join(root, file)) ? refusals : []),
                        ])
                    );
                steps.push({ run: "decide" });
                return result("verification");
            }
            if (request.problems.length === 0 && (overruled || (ready && !failed)))
                steps.push({ run: "package check" });
            else {
                const initiative = approval.plan.initiatives.find(
                    (i) => i.id === active.initiativeId
                );
                steps.push(
                    implementerStep(context, active, initiative, [
                        ...(failed
                            ? [
                                  ...(autonomous && entry.retry?.failure === failures
                                      ? [`What to change: ${entry.retry.instructions}`]
                                      : []),
                                  `Your earlier change is still in the working tree, and ${failure}.${entry?.failedBy === "checks" ? "" : " The same change is not accepted again."}`,
                              ]
                            : []),
                        ...(request.problems.length > 0
                            ? [
                                  "Your file request is not accepted and nothing was deleted or moved. Fix exactly these and write the whole request again:",
                                  ...request.problems.map((p) => `- ${p}`),
                              ]
                            : []),
                    ]),
                    { run: "package check" }
                );
                if (failed && !autonomous) {
                    steps.push({
                        note: `work package ${active.id} failed ${entry.failedBy === "checks" ? "the repository's checks" : `its verification (${entry.verificationFailures} so far)`}. Only the operator can end this another way, by typing ${entry.failedBy === "checks" ? "" : `/refactor:overrule ${active.id} <reason> (commit the change as it is, against the verifier) or `}/refactor:drop ${active.id} <reason> (give the work package up; its change is kept as a diff and undone)`,
                    });
                }
            }
        }
        return result("verification");
    }

    if (stage === "verification") {
        if (active && entry?.status === "implemented") {
            problems.push(`work package ${active.id} is not verified and settled yet`);
            // A change the operator overruled its verifier for needs no second verdict
            const overruled = overruleFor(decisions, active.id, entry.diffHash) !== undefined;
            const verification = overruled
                ? { problems: [] }
                : await loadVerification(context, active, entry, log, { autonomous });
            if (verification.problems.length > 0) {
                steps.push(
                    agentStep(context, "refactoring-verifier", [
                        `Audit ${audit.id}, verification of work package ${active.id}: ${active.title}`,
                        `Repository root: ${root}`,
                        `The diff to judge: ${packageEvidence(audit, active.id, "diff")} (diffHash "${entry.diffHash}"). The checks the orchestrator ran: ${packageEvidence(audit, active.id, "checks.txt")}`,
                        ...(existsSync(join(root, packageEvidence(audit, active.id, "commit.txt")))
                            ? [
                                  `The message the change is committed with: ${packageEvidence(audit, active.id, "commit.txt")}`,
                              ]
                            : []),
                        ...(recordedRuns(root, audit, active.id, entry.diffHash)
                            ? [
                                  `Further runs the orchestrator did itself for this change (the CLI did not run them): ${packageEvidence(audit, active.id, "runs.txt")}`,
                              ]
                            : []),
                        `The work package may change only: ${active.paths.join(", ")}. A file it deleted or moved is in the diff as a deletion (and, moved, as a new file).`,
                        `Acceptance criteria, one entry each and in this order:`,
                        ...active.acceptanceCriteria.map((c) => `- ${c}`),
                        `The plan is ${audit.rel}/plan.json.`,
                        ...(autonomous
                            ? [
                                  "This audit runs without a person, and what happens after a fail follows from your record: `regressions`, `lostTests` and `doubts` are required, each an empty list when there is nothing. Name every test the diff removes, renames or weakens in `lostTests`, with the test that keeps its guarantee (look for it; null when there is none). Put a doubt about authentication, row-level security, permissions, data loss, migrations, privacy or allergens in `doubts` only when this change gives rise to it.",
                              ]
                            : []),
                        `Result: write ${join(root, verificationFile(audit, active.id))} in the format of ${schemaPath("verification")}, with auditId "${audit.id}", workPackageId "${active.id}" and that diffHash.`,
                        ...redo(
                            existsSync(join(root, verificationFile(audit, active.id)))
                                ? verification.problems
                                : []
                        ),
                    ])
                );
            }
            // Whatever the verifier said: a pass is committed, a fail sends the package back
            steps.push({ run: "package settle" });
        } else if (state.activeWorkPackage) {
            problems.push(
                `work package ${state.activeWorkPackage} is active but not implemented: the audit state is inconsistent`
            );
        }
        return result(pending.length > 0 ? "implementation" : "close");
    }

    // close
    if (pending.length > 0)
        problems.push(
            `approved work packages are not verified: ${pending.map((wp) => wp.id).join(", ")}`
        );
    if (!state.closing || !existsSync(join(audit.dir, "report.md"))) {
        problems.push("the closing checks and the report are missing");
        steps.push({ run: "report" });
    } else {
        const regressed = regressions(state.baseline, state.closing);
        problems.push(...regressed);
        const own =
            autonomous && state.autonomous?.grantedAt === grant.record.grantedAt
                ? state.autonomous
                : undefined;
        if (regressed.length > 0 && autonomous && (own?.closingRuns ?? 0) < 2)
            // Once more: a check that stumbled must not keep the audit open all night
            steps.push({ run: "report" });
        else if (regressed.length > 0 && autonomous)
            stop ??= {
                code: "closing-checks-failed",
                reason: `${regressed.join("; ")}. The verified work packages are committed on the local branch; the audit is not closed`,
            };
        else if (regressed.length > 0)
            steps.push({
                note: "a check that passed before the audit fails now: the audit cannot close",
            });
    }
    return result("closed");
}

/**
 * Moves the audit to its next stage when nothing blocks the current one. What a stage change
 * leaves behind besides the state (the derived coverage, the summary, the close) is in
 * `outputs.mjs`, which the CLI calls.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string, now?: Date }} [options]
 * @returns {Promise<{ from: string, to: string }>}
 * @throws {Problems} When the gate is blocked.
 */
export async function advance(context, { home, now = new Date() } = {}) {
    const { problems, next } = await inspect(context, { home });
    if (problems.length > 0) throw new Problems(problems);
    const from = context.state.stage;
    moveTo(context, next, now);
    await saveState(context);
    return { from, to: next };
}

/** Records a stage change in the state (not saved). */
export function moveTo(context, to, now = new Date()) {
    context.state.history.push({ from: context.state.stage, to, at: now.toISOString() });
    context.state.stage = to;
}

/**
 * For the generated Markdown, the coverage command and the backlog: the audit's documents as
 * far as they are valid.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @returns {Promise<{ inventory: any, assignments: any, catalogue: any, findings: Map<string, any>, reviewed: Map<string, any>, plan: any, log: any[], preflight: any }>}
 *   `assignments` is the assignments document; `findings` holds the valid findings files by
 *   assignment, `reviewed` every finding that has a decision.
 */
export async function documents(context) {
    const survey = await loadSurvey(context);
    const log = readLog(context.audit.dir);
    const findings = new Map();
    let reviewed = new Map();
    if (survey.inventory && survey.assignments) {
        const discovery = await loadDiscovery(context, survey, log);
        for (const [id, entry] of discovery.byAssignment)
            if (entry.document) findings.set(id, entry.document);
        reviewed = (await loadReviews(context, survey, discovery, log)).findings;
    }
    let plan = null;
    try {
        plan = await readPlan(context);
    } catch (error) {
        if (!(error instanceof Problems)) throw error;
    }
    return {
        inventory: survey.inventory,
        assignments: survey.header,
        catalogue: survey.catalogue,
        findings,
        reviewed,
        plan,
        log,
        preflight: (await loadPreflight(context)).document,
    };
}
