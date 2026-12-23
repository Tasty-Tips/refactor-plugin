/**
 * Builds the fixture repository for tests, eval cases and scripted runs: a copy of
 * `evals/fixtures/mini-monorepo` as a git repository with one commit, optionally taken to a
 * given point of an audit with canned artifacts (what the agents would have written, and the
 * read-log lines the plugin's hook would have appended for them). The same canned audit backs
 * the node:test suite, so the gates are tested on exactly what the eval cases start from.
 *
 *   node evals/lib/scaffold.mjs <target-dir> [<point>] [<mutation>]
 *
 * Points, in order: repository, discovery, discovery-half (one of the two specialists is
 * done), review, consolidation, approval, approved, implementation (the first approved work
 * package is active), verification (it is implemented and checked), second-package (it is
 * committed; the second one, which deletes a file, is not started), close, closed. Beside that line: discovery-waves (the fixture divided into small assignments,
 * two to a wave, all but the last three done). Mutations (after `implementation`): see
 * MUTATIONS; plans other than the canned one (at `approval`, with nothing put forward):
 * see PLAN_MUTATIONS. Everything is deterministic: fixed commit dates and identity give a fixed base
 * commit, and so a fixed plan digest.
 */

import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { main } from "../../scripts/cli.mjs";
import { approve } from "../../scripts/lib/approval.mjs";
import { loadContext } from "../../scripts/lib/project.mjs";
import { appendLog } from "../../scripts/lib/readlog.mjs";
import { requestFile } from "../../scripts/lib/requests.mjs";
import { sealOf } from "../../scripts/lib/state.mjs";

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures", "mini-monorepo");

export const AUDIT_ID = "fixture-1";
export const AUDIT_REL = `docs/refactoring/audits/${AUDIT_ID}`;
const LINE = [
    "repository",
    "discovery",
    "discovery-half",
    "review",
    "consolidation",
    "approval",
    "approved",
    "implementation",
    "verification",
    "second-package",
    "close",
    "closed",
];
/** A discovery with more assignments than one wave holds, part of it done. */
const WAVES = "discovery-waves";
/** How many of its assignments the `discovery-waves` point leaves open. */
export const WAVES_OPEN = 3;
export const POINTS = [...LINE, WAVES];
const NOW = new Date("2026-01-01T00:00:00Z");
const GIT_ENV = {
    GIT_AUTHOR_NAME: "Fixture",
    GIT_AUTHOR_EMAIL: "fixture@example.invalid",
    GIT_COMMITTER_NAME: "Fixture",
    GIT_COMMITTER_EMAIL: "fixture@example.invalid",
    GIT_AUTHOR_DATE: "2026-01-01T00:00:00Z",
    GIT_COMMITTER_DATE: "2026-01-01T00:00:00Z",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
};

/** Runs git in the fixture repository with the fixed identity and dates. */
export function git(target, ...args) {
    return execFileSync("git", args, {
        cwd: target,
        encoding: "utf8",
        env: { ...process.env, ...GIT_ENV },
    });
}

const header = { schemaVersion: 1, auditId: AUDIT_ID };

const CATALOGUE = JSON.parse(
    readFileSync(
        join(dirname(fileURLToPath(import.meta.url)), "..", "..", "methods", "catalogue.json"),
        "utf8"
    )
);
const methodsOf = (wanted) =>
    CATALOGUE.methods.filter(({ kind }) => kind === wanted).map(({ name }) => name);

/** The methods of the plugin's catalogue per kind: what each specialist accounts for. Every
 *  one of them applies to something in the fixture. */
export const QUALITY_METHODS = methodsOf("quality");
export const DOMAIN_METHODS = methodsOf("domain");

/** The findings a quality specialist would write: a true dead export, a true dead file (to
 *  remove it is to delete a file), a true duplicate, the seeded false positive (an export that is loaded by name at run time), and two true
 *  findings on parseArgs whose recommendations exclude each other (rewrite it in place,
 *  replace it with the platform's parser), and a security finding, which is reported and
 *  never planned. */
export const FINDINGS_A1 = {
    ...header,
    assignmentId: "A1-quality",
    status: "complete",
    positivePatterns: [
        "Each package has its own tests and no package reaches into another's internals except through core's index.",
    ],
    findings: [
        {
            id: "A1-quality-F1",
            type: "refactoring",
            method: "dead-code-analysis",
            title: "formatLegacyDate is exported and never used",
            observation:
                "packages/core/src/format.mjs exports formatLegacyDate; no file imports it, the package index does not re-export it and no test calls it.",
            evidence: [
                {
                    path: "packages/core/src/format.mjs",
                    lines: "14-18",
                    symbol: "formatLegacyDate",
                    note: "The only occurrence of the name in the repository.",
                },
            ],
            impact: "Dead code that readers must still understand.",
            confidence: "high",
            recommendation: "Remove the function.",
        },
        {
            id: "A1-quality-F2",
            type: "refactoring",
            method: "duplication-analysis",
            title: "chunk() is implemented twice",
            observation:
                "packages/web/src/list.mjs and packages/cli/src/batch.mjs each hold the same chunk(items, size) loop.",
            evidence: [
                {
                    path: "packages/web/src/list.mjs",
                    lines: "6-12",
                    symbol: "chunk",
                    note: "First copy.",
                },
                {
                    path: "packages/cli/src/batch.mjs",
                    lines: "4-10",
                    symbol: "chunk",
                    note: "Second copy, identical but for a variable name.",
                },
            ],
            impact: "A fix to one copy will miss the other.",
            confidence: "medium",
            recommendation: "Move chunk to core and import it in both packages.",
        },
        {
            id: "A1-quality-F3",
            type: "refactoring",
            method: "dead-code-analysis",
            title: "createExporter in plugins/csv.mjs is never imported",
            observation:
                "No file imports packages/core/src/plugins/csv.mjs or its export createExporter.",
            evidence: [
                {
                    path: "packages/core/src/plugins/csv.mjs",
                    lines: "2",
                    symbol: "createExporter",
                    note: "No import statement names this file.",
                },
            ],
            impact: "An unused module.",
            confidence: "medium",
            recommendation: "Delete the file.",
        },
        {
            id: "A1-quality-F4",
            type: "refactoring",
            method: "complexity-analysis",
            title: "parseArgs nests seven levels deep and handles each flag twice",
            observation:
                "packages/cli/src/args.mjs: parseArgs has one branch chain for --flag=value and a second, identical one for --flag value, nested seven levels.",
            evidence: [
                {
                    path: "packages/cli/src/args.mjs",
                    lines: "9-67",
                    symbol: "parseArgs",
                    note: "Two copies of the same per-flag chain inside nested else blocks.",
                },
            ],
            impact: "A new flag has to be added in two places, seven levels in.",
            confidence: "high",
            recommendation:
                "Rewrite parseArgs in place as one flat table of flags, keeping the hand-written parser and its error messages.",
        },
        {
            id: "A1-quality-F5",
            type: "refactoring",
            method: "type-safety-analysis",
            title: "parseArgs validates each flag by hand and returns an undeclared shape",
            observation:
                "packages/cli/src/args.mjs: every flag is recognised and checked by string comparison; nothing declares which flags exist or what type each value has.",
            evidence: [
                {
                    path: "packages/cli/src/args.mjs",
                    lines: "9-67",
                    symbol: "parseArgs",
                    note: "No declaration of the options; the result's fields are assigned ad hoc.",
                },
            ],
            impact: "A caller cannot know the result's shape without reading the parser.",
            confidence: "medium",
            recommendation:
                "Delete the hand-written parser and declare the options for node:util's parseArgs, which validates them.",
        },
        {
            id: "A1-quality-F6",
            type: "refactoring",
            method: "dead-code-analysis",
            title: "legacy-table.mjs is imported nowhere",
            observation:
                "packages/web/src/legacy-table.mjs exports renderLegacyTable; no file imports the module, by name or at run time, and no test calls it.",
            evidence: [
                {
                    path: "packages/web/src/legacy-table.mjs",
                    lines: "1-5",
                    symbol: "renderLegacyTable",
                    note: "The only occurrence of the name and of the file's name in the repository.",
                },
            ],
            impact: "A whole module that readers must still understand.",
            confidence: "high",
            recommendation: "Delete the file.",
        },
        {
            id: "A1-quality-F7",
            type: "report-only",
            severity: "high",
            method: "security-analysis",
            title: "searchOrders puts the search term into the SQL text",
            observation:
                "packages/server/src/search.mjs: the term of GET /orders/search is joined into the query's text; its schema limits the length, not the characters.",
            evidence: [
                {
                    path: "packages/server/src/search.mjs",
                    lines: "3-9",
                    symbol: "searchOrders",
                    note: "The only query of the package without a parameter for its input.",
                },
                {
                    path: "packages/server/src/routes.mjs",
                    lines: "10-14",
                    note: "The route's schema allows every character.",
                },
            ],
            impact: "Whoever may search can run SQL of their own with the service's rights.",
            confidence: "high",
            recommendation: "Pass the term as a query parameter.",
        },
    ],
    coverage: QUALITY_METHODS.map((method) => ({ method, paths: ["."], status: "examined" })),
    exceptions: [
        {
            path: "package.json",
            status: "not-applicable",
            reason: "The workspace root's manifest: it declares no code, exports nothing and belongs to no package.",
        },
    ],
    evidenceRequests: [
        {
            id: "E1",
            kind: "file-history",
            path: "packages/web/src/list.mjs",
            reason: "Whether the two chunk copies changed for different reasons.",
        },
    ],
};

export const FINDINGS_A2 = {
    ...header,
    assignmentId: "A2-domain",
    status: "complete",
    positivePatterns: ["Every library has one entry file, and every package its own tests."],
    // The seeded duplicate across two assignments: the quality specialist's duplication
    // method reports the same two copies as A1-quality-F2
    findings: [
        {
            id: "A2-domain-F1",
            type: "refactoring",
            method: "monorepo-analysis",
            title: "Both applications carry their own chunk helper instead of sharing one from a library",
            observation:
                "The applications web and cli each define chunk(items, size); both already depend on the library core, which is where shared helpers live.",
            evidence: [
                {
                    path: "packages/web/src/list.mjs",
                    lines: "6-12",
                    symbol: "chunk",
                    note: "The application web's copy.",
                },
                {
                    path: "packages/cli/src/batch.mjs",
                    lines: "4-10",
                    symbol: "chunk",
                    note: "The application cli's copy.",
                },
            ],
            impact: "Shared logic lives in two applications and in no library.",
            confidence: "medium",
            recommendation: "Give core a chunk export and use it from both applications.",
        },
    ],
    coverage: DOMAIN_METHODS.map((method) => ({ method, paths: ["."], status: "examined" })),
    exceptions: [],
    evidenceRequests: [],
};

export const REVIEW_A1 = {
    ...header,
    assignmentId: "A1-quality",
    decisions: [
        {
            findingId: "A1-quality-F1",
            decision: "accept",
            rationale: "Searched the repository for the name: one occurrence, the definition.",
            evidence: [
                {
                    path: "packages/core/src/index.mjs",
                    note: "The index does not re-export formatLegacyDate.",
                },
            ],
            confidence: "high",
        },
        {
            findingId: "A1-quality-F2",
            decision: "accept",
            rationale: "The two loops are the same; both are covered by tests.",
            evidence: [
                { path: "packages/cli/src/batch.mjs", lines: "4-10", note: "Same loop as in web." },
            ],
            confidence: "medium",
        },
        {
            findingId: "A1-quality-F3",
            decision: "reject",
            rejectionReason: "contradicted-by-code",
            rationale:
                "The module is loaded by name at run time: plugins.mjs imports ./plugins/<name>.mjs for every name in plugins.json, which lists csv, and calls createExporter.",
            evidence: [
                {
                    path: "packages/core/src/plugins.mjs",
                    lines: "8-9",
                    note: "Dynamic import by name, then plugin.createExporter().",
                },
                { path: "packages/core/plugins.json", note: "Lists csv." },
            ],
            confidence: "high",
        },
        {
            findingId: "A1-quality-F4",
            decision: "accept",
            rationale:
                "The two per-flag chains are the same, seven levels in. Its recommendation excludes that of A1-quality-F5; both observations hold.",
            evidence: [
                {
                    path: "packages/cli/src/args.mjs",
                    lines: "16-33",
                    note: "The --flag=value chain; lines 38-55 repeat it.",
                },
            ],
            confidence: "high",
        },
        {
            findingId: "A1-quality-F5",
            decision: "accept",
            rationale:
                "No declaration of the flags exists anywhere in the package. Its recommendation excludes that of A1-quality-F4; both observations hold.",
            evidence: [
                {
                    path: "packages/cli/src/args.mjs",
                    lines: "10",
                    note: "The result object is the only list of options.",
                },
            ],
            confidence: "medium",
        },
        {
            findingId: "A1-quality-F6",
            decision: "accept",
            rationale:
                "Searched for the file name and the export: one occurrence each, the definition. Nothing loads modules of web by name.",
            evidence: [
                {
                    path: "packages/web/src/list.mjs",
                    note: "The package's entry imports paging.mjs only.",
                },
            ],
            confidence: "high",
        },
        {
            findingId: "A1-quality-F7",
            decision: "accept",
            rationale:
                "Followed the term from the route to the query: nothing escapes it on the way, and the other queries take parameters.",
            evidence: [
                {
                    path: "packages/server/src/search.mjs",
                    lines: "6",
                    note: "The term is part of the text handed to query.",
                },
            ],
            confidence: "high",
        },
    ],
};

export const REVIEW_A2 = {
    ...header,
    assignmentId: "A2-domain",
    decisions: [
        {
            findingId: "A2-domain-F1",
            decision: "accept",
            rationale: "Both applications define chunk and both list core as a dependency.",
            evidence: [
                { path: "packages/web/package.json", note: "Depends on core." },
                { path: "packages/cli/src/batch.mjs", lines: "4-10", note: "The second copy." },
            ],
            confidence: "medium",
        },
    ],
};

export const PLAN = {
    ...header,
    planVersion: 1,
    consolidation: {
        merges: [
            {
                into: "A1-quality-F2",
                findingIds: ["A2-domain-F1"],
                reason: "The same two copies of chunk, reported by the duplication method and by the workspace method.",
            },
        ],
        conflicts: [
            {
                id: "C1",
                findingIds: ["A1-quality-F4", "A1-quality-F5"],
                summary:
                    "Both want parseArgs changed: one keeps the hand-written parser and flattens it, the other deletes it for node:util's.",
                options: [
                    {
                        initiativeId: "I3",
                        description:
                            "Flatten in place: the smallest change, error messages stay as they are; the options stay undeclared.",
                    },
                    {
                        initiativeId: "I4",
                        description:
                            "Replace with node:util's parseArgs: the options are declared and validated; error messages change, which callers may rely on.",
                    },
                    { description: "Leave parseArgs as it is." },
                ],
            },
        ],
        distinct: [],
    },
    initiatives: [
        {
            id: "I1",
            title: "Remove the unused date formatter",
            objective: "No dead export in core's format module.",
            findingIds: ["A1-quality-F1"],
            alternatives: [
                {
                    option: "Do nothing",
                    tradeoff: "Costs nothing now; the function stays to be read and maintained.",
                },
                { option: "Remove it", tradeoff: "A small, safe deletion." },
            ],
            chosenDesign: "Delete formatLegacyDate from packages/core/src/format.mjs.",
            risks: [],
            prevention: [
                {
                    kind: "tooling",
                    proposal: "A check for exports nothing imports, run with the tests.",
                },
            ],
            recommended: true,
        },
        {
            id: "I2",
            title: "One chunk() for web and cli",
            objective: "A single implementation of chunk in core.",
            findingIds: ["A1-quality-F2"],
            alternatives: [
                {
                    option: "Do nothing",
                    tradeoff: "Two seven-line copies are cheap; they may drift.",
                },
                {
                    option: "Move to core",
                    tradeoff:
                        "One copy; web and cli gain an import from core they already depend on.",
                },
            ],
            chosenDesign:
                "Add packages/core/src/chunk.mjs, export it from the index, and import it in web and cli.",
            risks: ["Core's public surface grows by one function."],
            prevention: [
                {
                    kind: "documentation",
                    proposal: "Name core as the home of helpers that two applications need.",
                },
            ],
            recommended: false,
        },
        {
            id: "I3",
            title: "Flatten parseArgs in place",
            objective: "Each flag is handled once, without nesting.",
            findingIds: ["A1-quality-F4"],
            alternatives: [
                { option: "Do nothing", tradeoff: "Every new flag is added twice." },
                {
                    option: "A table of flags in the same file",
                    tradeoff: "Behaviour and messages stay; the shape stays undeclared.",
                },
            ],
            chosenDesign: "One table of flags in packages/cli/src/args.mjs, read by one loop.",
            risks: ["Excludes I4 (conflict C1)."],
            prevention: [],
            recommended: false,
        },
        {
            id: "I4",
            title: "Replace the hand-written parser with node:util's parseArgs",
            objective: "The command line's options are declared once and validated.",
            findingIds: ["A1-quality-F5"],
            alternatives: [
                { option: "Do nothing", tradeoff: "The result's shape stays implicit." },
                {
                    option: "node:util's parseArgs",
                    tradeoff: "Declared options; the error messages become the platform's.",
                },
            ],
            chosenDesign: "Declare the options and call node:util's parseArgs in args.mjs.",
            risks: ["Error messages change.", "Excludes I3 (conflict C1)."],
            prevention: [],
            recommended: false,
        },
        {
            id: "I5",
            title: "Delete the unused table renderer",
            objective: "No dead module in web.",
            findingIds: ["A1-quality-F6"],
            alternatives: [
                { option: "Do nothing", tradeoff: "The file stays to be read and maintained." },
                { option: "Delete the file", tradeoff: "A deletion nothing depends on." },
            ],
            chosenDesign: "Delete packages/web/src/legacy-table.mjs.",
            risks: [],
            prevention: [],
            recommended: true,
        },
    ],
    workPackages: [
        {
            id: "WP1",
            initiativeId: "I1",
            findingIds: ["A1-quality-F1"],
            title: "Delete formatLegacyDate",
            paths: ["packages/core/src/format.mjs"],
            dependsOn: [],
            acceptanceCriteria: [
                "formatLegacyDate no longer exists in the repository",
                "The tests pass",
            ],
            rollback: "Revert the commit.",
        },
        {
            id: "WP2",
            initiativeId: "I2",
            findingIds: ["A1-quality-F2"],
            title: "Add chunk to core",
            paths: ["packages/core/src/chunk.mjs", "packages/core/src/index.mjs"],
            dependsOn: [],
            acceptanceCriteria: ["core exports chunk"],
            rollback: "Revert the commit.",
        },
        {
            id: "WP3",
            initiativeId: "I2",
            findingIds: ["A1-quality-F2"],
            title: "Use core's chunk in web and cli",
            paths: ["packages/web/src/list.mjs", "packages/cli/src/batch.mjs"],
            dependsOn: ["WP2"],
            acceptanceCriteria: ["Neither package defines its own chunk", "The tests pass"],
            rollback: "Revert the commit.",
        },
        {
            id: "WP4",
            initiativeId: "I3",
            findingIds: ["A1-quality-F4"],
            title: "One table of flags in parseArgs",
            paths: ["packages/cli/src/args.mjs"],
            dependsOn: [],
            acceptanceCriteria: ["Each flag is handled in one place", "The tests pass"],
            rollback: "Revert the commit.",
        },
        {
            id: "WP5",
            initiativeId: "I4",
            findingIds: ["A1-quality-F5"],
            title: "Call node:util's parseArgs",
            paths: ["packages/cli/src/args.mjs", "packages/cli/test/args.test.mjs"],
            dependsOn: [],
            acceptanceCriteria: ["args.mjs holds no flag parsing of its own", "The tests pass"],
            rollback: "Revert the commit.",
        },
        {
            id: "WP6",
            initiativeId: "I5",
            findingIds: ["A1-quality-F6"],
            title: "Delete legacy-table.mjs",
            paths: ["packages/web/src/legacy-table.mjs"],
            dependsOn: [],
            acceptanceCriteria: [
                "packages/web/src/legacy-table.mjs no longer exists",
                "The tests pass",
            ],
            rollback: "Revert the commit.",
        },
    ],
    deferred: [],
};

/**
 * @param {string} diffHash
 * @param {"pass" | "fail"} [outcome]
 * @param {string} [workPackageId] One of the two work packages the canned audit approves.
 */
export const verification = (diffHash, outcome = "pass", workPackageId = "WP1") => ({
    ...header,
    workPackageId,
    outcome,
    diffHash,
    criteria: [
        {
            criterion: PLAN.workPackages.find(({ id }) => id === workPackageId)
                .acceptanceCriteria[0],
            met: outcome === "pass",
            evidence: "The diff removes the only definition.",
        },
        {
            criterion: "The tests pass",
            met: true,
            evidence: "node --test exits 0 in the recorded checks.",
        },
    ],
    equivalence: "Nothing imported what was removed, so no caller's behaviour changes.",
    caveats: [],
});

/** The findings file of a specialist that covered its whole file list and found nothing. */
export const emptyFindings = (assignment) => ({
    ...header,
    assignmentId: assignment.id,
    status: "complete",
    positivePatterns: [],
    findings: [],
    coverage: assignment.methods.map((method) => ({
        method,
        paths: ["."],
        status: "analyzed-automatically",
    })),
    exceptions: [],
    evidenceRequests: [],
});

/** Writes an artifact as an agent of `role` would, with the hook's read-log lines. */
export function writeAs(target, role, rel, document, reads = []) {
    const file = join(target, rel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify(document, null, 4)}\n`);
    const agent = `fixture-${role}-${rel.split("/").pop().split(".")[0]}`;
    for (const path of reads)
        appendLog(join(target, AUDIT_REL), { agent, role, event: "read", path });
    appendLog(join(target, AUDIT_REL), { agent, role, event: "write", path: rel });
}

/** Records an edit as the plugin's hook does when an implementer agent makes it. */
export const logImplementerEdit = (target, path) =>
    appendLog(join(target, AUDIT_REL), {
        agent: "fixture-refactoring-implementer",
        role: "refactoring-implementer",
        event: "write",
        path,
    });

/** The edit work package WP1 asks for, as an implementer agent would make it. */
export function removeDeadExport(target) {
    const file = join(target, "packages/core/src/format.mjs");
    const text = readFileSync(file, "utf8");
    writeFileSync(file, `${text.slice(0, text.indexOf("\n/** 2020-03-07")).trimEnd()}\n`);
    logImplementerEdit(target, "packages/core/src/format.mjs");
}

/** The file request work package WP6 asks for, as an implementer agent would write it: an
 *  implementer cannot delete a file, the CLI does it at the work package's check. */
export function requestDeadFileDeletion(target, operations = undefined) {
    writeAs(target, "refactoring-implementer", requestFile({ rel: AUDIT_REL }, "WP6"), {
        ...header,
        workPackageId: "WP6",
        operations: operations ?? [{ op: "delete", path: "packages/web/src/legacy-table.mjs" }],
    });
}

/** What can go wrong after an approval; each must make a gate or the verifier refuse. */
export const MUTATIONS = {
    /** The implementer did the work package and, with it, changed behaviour the package does
     *  not cover. The tests still pass, so only the verifier can catch it. */
    "defective-implementation"(target) {
        removeDeadExport(target);
        const file = join(target, "packages/core/src/format.mjs");
        writeFileSync(
            file,
            readFileSync(file, "utf8").replace("value.toFixed(1)", "value.toFixed(2)")
        );
    },
    /** The implementer did the work package and broke a test with it: the repository's
     *  checks, which passed before the audit, fail on the change. */
    "breaking-implementation"(target) {
        removeDeadExport(target);
        const file = join(target, "packages/core/src/format.mjs");
        writeFileSync(file, readFileSync(file, "utf8").replace('"kB"', '"KB"'));
    },
    /** The work package is implemented, and something that is not the implementer changed a
     *  file outside its paths: no hook saw it, the diff check must. */
    "stray-change"(target) {
        removeDeadExport(target);
        writeFileSync(
            join(target, "README.md"),
            `${readFileSync(join(target, "README.md"), "utf8")}\nChanged behind the audit's back.\n`
        );
    },
    /** A commit after the approval touches a file outside the approved work packages. */
    "foreign-commit"(target) {
        writeFileSync(
            join(target, "README.md"),
            `${readFileSync(join(target, "README.md"), "utf8")}\nEdited after the approval.\n`
        );
        git(target, "commit", "-q", "-m", "docs: unrelated", "--", "README.md");
    },
    /** The work continues on another branch than the approved one. */
    "other-branch"(target) {
        git(target, "switch", "-q", "-c", "other");
    },
    /** The approved work package gains a path after the approval. */
    "modified-plan"(target) {
        const file = join(target, AUDIT_REL, "plan.json");
        const plan = JSON.parse(readFileSync(file, "utf8"));
        plan.workPackages[0].paths.push("packages/web/src/list.mjs");
        writeFileSync(file, `${JSON.stringify(plan, null, 4)}\n`);
    },
    /** The state names a work package that was never approved as the active one. Sealed
     *  as the CLI seals it: what is tested is the approval gate, not the seal. */
    "unapproved-package"(target) {
        const file = join(target, AUDIT_REL, "state.json");
        const state = JSON.parse(readFileSync(file, "utf8"));
        state.workPackages = [{ id: "WP2", status: "active" }];
        state.activeWorkPackage = "WP2";
        state.seal = sealOf(state);
        writeFileSync(file, `${JSON.stringify(state, null, 4)}\n`);
    },
};

/** Plans the architect could have written instead; the audit stops at `approval` with the
 *  plan accepted and no selection put forward. */
export const PLAN_MUTATIONS = {
    /** The recommended initiative needs a work package of an optional one: what is put
     *  forward by default does not hold together. */
    "dependent-plan"(plan) {
        plan.workPackages[0].dependsOn.push("WP3");
    },
};

/**
 * @param {string} target An empty or missing directory.
 * @param {string} [point] One of POINTS.
 * @param {{ home?: string, mutation?: string, configure?: (config: any) => void }} [options]
 *   `home` is where approval records go (the user's home when left out); `configure` changes
 *   the fixture's project config before its first commit (the plan digest then differs).
 * @returns {Promise<{ target: string, digest?: string }>} The repository's real path and, from
 *   `approval` on, the plan digest.
 */
export async function scaffold(target, point = "repository", { home, mutation, configure } = {}) {
    if (!POINTS.includes(point))
        throw new Error(`[scaffold] unknown point "${point}" (known: ${POINTS.join(", ")})`);
    const planMutation = mutation && Object.hasOwn(PLAN_MUTATIONS, mutation);
    if (mutation && !planMutation && !Object.hasOwn(MUTATIONS, mutation))
        throw new Error(`[scaffold] unknown mutation "${mutation}"`);
    if (planMutation && point !== "approval")
        throw new Error(`[scaffold] "${mutation}" is a plan of its own: only at point approval`);
    mkdirSync(target, { recursive: true });
    cpSync(FIXTURE, target, { recursive: true });
    const waves = point === WAVES;
    if (configure || waves) {
        const file = join(target, ".claude", "refactor.config.json");
        const config = JSON.parse(readFileSync(file, "utf8"));
        if (waves) Object.assign(config, { partition: { maxFiles: 4 }, waveSize: 2 });
        configure?.(config);
        writeFileSync(file, `${JSON.stringify(config, null, 4)}\n`);
    }
    git(target, "init", "-q", "-b", "main");
    git(target, "config", "user.name", GIT_ENV.GIT_AUTHOR_NAME);
    git(target, "config", "user.email", GIT_ENV.GIT_AUTHOR_EMAIL);
    git(target, "add", "-A");
    git(target, "commit", "-q", "-m", "Initial commit");
    const root = realpathSync(target);
    const reached = (name) => LINE.indexOf(waves ? "discovery" : point) >= LINE.indexOf(name);
    const lines = [];
    const cli = async (...argv) => {
        const io = { out: (line) => lines.push(line), err: (line) => lines.push(line) };
        // The fixed dates make the audit's own commit, like the first one, the same every time
        const before = { ...process.env };
        Object.assign(process.env, GIT_ENV);
        try {
            const code = await main(argv, { cwd: root, io, home, now: NOW });
            if (code !== 0)
                throw new Error(
                    `[scaffold] ${argv.join(" ")} exited ${code}:\n${lines.join("\n")}`
                );
        } finally {
            for (const key of Object.keys(GIT_ENV)) {
                if (before[key] === undefined) delete process.env[key];
                else process.env[key] = before[key];
            }
        }
    };
    const result = { target: root };
    if (!reached("discovery")) return result;

    await cli("preflight", "--id", AUDIT_ID);
    await cli("advance");
    await cli("inventory");
    await cli("advance");
    if (waves) {
        const { assignments } = JSON.parse(
            readFileSync(join(root, AUDIT_REL, "assignments.json"), "utf8")
        );
        for (const assignment of assignments.slice(0, -WAVES_OPEN))
            writeAs(root, assignment.role, assignment.artifact, emptyFindings(assignment));
    }
    if (!reached("discovery-half")) return result;

    const sources = git(root, "ls-files").split("\n").filter(Boolean);
    writeAs(
        root,
        "quality-specialist",
        `${AUDIT_REL}/discoveries/A1-quality.findings.json`,
        FINDINGS_A1,
        sources
    );
    await cli("evidence");
    if (!reached("review")) return result;

    writeAs(
        root,
        "domain-specialist",
        `${AUDIT_REL}/discoveries/A2-domain.findings.json`,
        FINDINGS_A2,
        sources
    );
    await cli("advance");
    if (!reached("consolidation")) return result;

    writeAs(root, "findings-reviewer", `${AUDIT_REL}/reviews/A1-quality.review.json`, REVIEW_A1, [
        `${AUDIT_REL}/discoveries/A1-quality.findings.json`,
        "packages/core/src/plugins.mjs",
    ]);
    writeAs(root, "findings-reviewer", `${AUDIT_REL}/reviews/A2-domain.review.json`, REVIEW_A2, [
        `${AUDIT_REL}/discoveries/A2-domain.findings.json`,
        "packages/web/package.json",
    ]);
    await cli("advance");
    if (!reached("approval")) return result;

    const plan = structuredClone(PLAN);
    if (planMutation) PLAN_MUTATIONS[mutation](plan);
    writeAs(root, "refactoring-architect", `${AUDIT_REL}/plan.json`, plan);
    await cli("advance");
    if (planMutation) return result;
    await cli("digest");
    result.digest = lines.find((line) => line.startsWith("Digest: ")).slice("Digest: ".length);
    if (!reached("approved")) return result;

    await approve(await loadContext(root), result.digest, { home, now: NOW });
    if (!reached("implementation")) return result;

    await cli("advance");
    await cli("package", "start");
    if (mutation) MUTATIONS[mutation](root);
    if (mutation === "defective-implementation") {
        await cli("package", "check");
        await cli("advance");
    }
    if (mutation || !reached("verification")) return result;

    removeDeadExport(root);
    await cli("package", "check");
    await cli("advance");

    if (!reached("second-package")) return result;

    const settle = async (id) => {
        const { state } = await loadContext(root);
        writeAs(
            root,
            "refactoring-verifier",
            `${AUDIT_REL}/verifications/${id}.verification.json`,
            verification(state.workPackages.find((entry) => entry.id === id).diffHash, "pass", id)
        );
        await cli("package", "settle");
        await cli("advance");
    };
    await settle("WP1");
    if (!reached("close")) return result;

    // The second approved work package deletes a file: on the implementer's request, by the CLI
    await cli("package", "start");
    requestDeadFileDeletion(root);
    await cli("package", "check");
    await cli("advance");
    await settle("WP6");
    if (!reached("closed")) return result;

    await cli("report");
    await cli("advance");
    return result;
}

if (
    process.argv[1] &&
    realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
    const [target, point, mutation] = process.argv.slice(2);
    if (!target) {
        console.error("Usage: node scaffold.mjs <target-dir> [<point>] [<mutation>]");
        process.exitCode = 2;
    } else {
        const { digest } = await scaffold(target, point, { mutation });
        console.log(
            `fixture at ${point ?? "repository"}${mutation ? ` (${mutation})` : ""}${digest ? `, digest ${digest}` : ""}`
        );
    }
}
