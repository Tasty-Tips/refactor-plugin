/**
 * Autonomous mode: the operator's grant (who can give it, what it is bound to), the decisions
 * it lets agents make and the ones the code refuses whatever they write, the limits that end
 * every loop, and the records that say who decided.
 */

import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";

import {
    PLAN,
    git,
    removeDeadExport,
    requestDeadFileDeletion,
    verification,
    writeAs,
} from "../evals/lib/scaffold.mjs";
import { main } from "../scripts/cli.mjs";
import { recordFile } from "../scripts/lib/approval.mjs";
import { MAX_ISSUES } from "../scripts/lib/autonomy.mjs";
import {
    MAX_FAILURES,
    criteriaOutsidePaths,
    judgePackageDecision,
    judgePlanDecision,
    mustDrop,
    removedTests,
    sensitiveFiles,
    verificationProblems,
} from "../scripts/lib/delegation.mjs";
import { grantFile, parseGrant } from "../scripts/lib/grants.mjs";
import {
    AUDIT_ID,
    AUDIT_REL,
    HOME,
    cleanup,
    cli,
    editJson,
    fixture,
    hook,
    verdict,
    write,
} from "./helpers/fixture.mjs";

after(cleanup);

const SESSION = "night-session-1";
const PLAN_DECISION = `${AUDIT_REL}/decisions/plan.decision.json`;
const FORMAT = "packages/core/src/format.mjs";
const SAFE = { regressions: [], lostTests: [], doubts: [] };

const json = (root, rel) => JSON.parse(readFileSync(join(root, rel), "utf8"));
const state = (root) => json(root, `${AUDIT_REL}/state.json`);
const entryOf = (root, id) => state(root).workPackages.find((entry) => entry.id === id);
const type = (root, prompt, extra = {}) =>
    hook("approval", { prompt, session_id: SESSION, ...extra }, root);
const grant = (root, rest = "") =>
    type(root, `/refactor:audit --autonomous --id ${AUDIT_ID}${rest}`);
const granted = (root) => {
    const { output } = grant(root);
    assert.match(output.systemMessage, /has autonomous mode/);
};
const blocked = ({ output }, reason) => {
    assert.equal(output?.decision, "block");
    assert.match(output.reason, reason);
};

async function ok(root, ...argv) {
    const { code, out, err } = await cli(root, ...argv);
    assert.equal(code, 0, `${argv.join(" ")}: ${err}`);
    return out;
}

async function refused(root, argv, reason) {
    const { code, err } = await cli(root, ...argv);
    assert.equal(code, 1, `${argv.join(" ")} was not refused`);
    assert.match(err, reason);
}

/** The status as the audit's own session asks for it, at a given minute. */
async function look(root, minute = 0) {
    const out = [];
    const io = { out: (line) => out.push(line), err: (line) => out.push(line) };
    await main(["status", "--session", SESSION], {
        cwd: root,
        io,
        home: HOME,
        now: new Date(Date.UTC(2030, 0, 1, 0, 2 * minute)),
    });
    // The briefs are in files: read here as the agents do
    return out
        .join("\n")
        .replace(/Your whole brief is the file (\S+\.md)\..*/g, (_, file) =>
            readFileSync(file, "utf8")
        );
}

const hashIn = (brief, name) => new RegExp(`${name} "([0-9a-f]{64})"`).exec(brief)[1];

/** What the decision agent would write on the fixture's plan. */
async function planDecision(root, change = () => {}) {
    const document = {
        schemaVersion: 1,
        auditId: AUDIT_ID,
        planHash: hashIn(await look(root), "planHash"),
        outcome: "approve",
        reason: "Small, clear and covered by the tests.",
        workPackages: PLAN.workPackages.map(({ id }) => ({
            id,
            decision: ["WP1", "WP6"].includes(id) ? "approve" : "leave-out",
            reason: `Judged ${id} on its own.`,
            withinPaths: true,
            verifiable: true,
            worthTheRisk: ["WP1", "WP6"].includes(id),
        })),
        conflicts: [{ id: "C1", initiativeId: null, reason: "Neither is worth it now." }],
        followUps: ["Look at the parser by hand."],
    };
    change(document);
    writeAs(root, "refactoring-decider", PLAN_DECISION, document);
    return document;
}

const approveOnly =
    (...ids) =>
    (document) => {
        for (const item of document.workPackages) {
            item.decision = ids.includes(item.id) ? "approve" : "leave-out";
            item.worthTheRisk = ids.includes(item.id);
        }
    };

/** An audit approved by delegation, at implementation with its first package started. */
async function delegated(change, variant) {
    const { root } = await fixture("approval", undefined, variant);
    granted(root);
    await planDecision(root, change);
    await ok(root, "decide");
    await ok(root, "advance");
    await ok(root, "package", "start");
    return root;
}

/** One round of WP1: the change (once), the checks, a verification, the settlement. */
async function round(root, outcome, extra = {}) {
    if (readFileSync(join(root, FORMAT), "utf8").includes("formatLegacyDate"))
        removeDeadExport(root);
    await ok(root, "package", "check");
    await ok(root, "advance");
    const { diffHash } = entryOf(root, "WP1");
    writeAs(root, "refactoring-verifier", `${AUDIT_REL}/verifications/WP1.verification.json`, {
        ...verification(diffHash, outcome),
        ...SAFE,
        ...extra,
    });
    await ok(root, "package", "settle");
    return diffHash;
}

const decisionRel = (n) => `${AUDIT_REL}/decisions/WP1.${n}.decision.json`;
const packageDecision = (root, n, diffHash, fields) =>
    writeAs(root, "refactoring-decider", decisionRel(n), {
        schemaVersion: 1,
        auditId: AUDIT_ID,
        workPackageId: "WP1",
        diffHash,
        outcome: "drop",
        reason: "Not worth another round.",
        kind: "wording",
        fixWithinPaths: true,
        followUps: [],
        ...fields,
    });

// The grant

test("a grant is one exact command: an id, plain paths, nothing else", () => {
    assert.deepEqual(parseGrant("/refactor:audit --autonomous --id a-1 packages/core/ ./src"), {
        id: "a-1",
        scope: ["packages/core", "src"],
    });
    assert.deepEqual(parseGrant("/refactor:audit src --id a-1 --autonomous"), {
        id: "a-1",
        scope: ["src"],
    });
    for (const [rest, reason] of [
        ["", /needs --id/],
        [" --id", /needs --id/],
        [" --id a/b", /cannot be an audit's id/],
        [" --id a --one-stage", /--one-stage does not go with/],
        [" --id a --id b", /--id does not go with/],
        [" --id a ../other", /not a plain path/],
        [" --id a /etc", /not a plain path/],
        [' --id a "x"', /not a plain path/],
        [" --id a\nand more", /on one line/],
    ])
        assert.throws(
            () => parseGrant(`/refactor:audit --autonomous${rest}`),
            ({ problems }) => reason.test(problems.join(" ")),
            rest
        );
});

test("only a prompt the operator types grants, and it is stored outside the repository", async () => {
    const { root } = await fixture("approval");
    for (const agent of [{ agent_id: "x" }, { agent_type: "general-purpose" }])
        blocked(
            type(root, `/refactor:audit --autonomous --id ${AUDIT_ID}`, agent),
            /Only the operator grants/
        );
    blocked(type(root, "/refactor:audit --autonomous"), /needs --id/);
    blocked(type(root, "/refactor:audit --autonomous --id other"), /is open here, not other/);
    blocked(grant(root, " packages/core"), /covers the whole repository, not packages\/core/);
    assert.equal(existsSync(grantFile(root, AUDIT_ID, HOME)), false);
    granted(root);
    const file = grantFile(root, AUDIT_ID, HOME);
    assert.ok(file.startsWith(HOME));
    const record = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(record.branch, state(root).repository.branch);
    assert.equal(record.baseCommit, state(root).repository.baseCommit);
    // No tool of the session writes there
    for (const role of [null, "refactoring-decider"])
        assert.equal(verdict(hook("write-guard", write(role, file), root)).decision, "deny");
});

test("without a grant nothing changes: the audit waits for the operator", async () => {
    const { root } = await fixture("approval");
    type(root, "/refactor:audit");
    const out = await look(root);
    assert.doesNotMatch(out, /autonomous|refactoring-decider|decide/);
    writeAs(root, "refactoring-decider", PLAN_DECISION, {});
    await refused(root, ["decide"], /no autonomous mode that holds.*the operator's/);
    assert.equal(
        verdict(hook("write-guard", write("refactoring-decider", join(root, PLAN_DECISION)), root))
            .decision,
        "deny"
    );
    assert.equal(existsSync(recordFile(root, AUDIT_ID, HOME)), false);
});

test("a grant for something else, a revoked or a damaged one decides nothing", async () => {
    const { root } = await fixture("approval");
    granted(root);
    await planDecision(root);
    const file = grantFile(root, AUDIT_ID, HOME);
    const original = readFileSync(file, "utf8");
    for (const [change, reason] of [
        [{ branch: "main" }, /it is for branch main/],
        [{ scope: ["packages/core"] }, /it is for another scope/],
        [{ baseCommit: "0".repeat(40) }, /another base commit/],
        [{ auditId: "fixture-2" }, /another audit/],
        [{ forged: true }, /no autonomous mode that holds/],
    ]) {
        writeFileSync(file, JSON.stringify({ ...JSON.parse(original), ...change }));
        await refused(root, ["decide"], reason);
        assert.match(await look(root), /autonomous: off/);
    }
    writeFileSync(file, original);
    blocked(type(root, "/refactor:revoke"), /exactly \/refactor:revoke/);
    blocked(type(root, "/refactor:revoke other"), /has no grant/);
    assert.match(type(root, `/refactor:revoke ${AUDIT_ID}`).output.systemMessage, /is revoked/);
    await refused(root, ["decide"], /the operator revoked it/);
    assert.equal(existsSync(recordFile(root, AUDIT_ID, HOME)), false);
});

test("a grant starts the audit it was given for and no other", async () => {
    const { root } = await fixture("repository");
    const start = ["preflight", "--autonomous", "--id"];
    await refused(root, [...start, "night-1"], /no grant of autonomous mode is on record/);
    assert.match(
        type(root, "/refactor:audit --autonomous --id night-1 packages/core/").output.systemMessage,
        /audit night-1 on branch refactor\/night-1 \(packages\/core\) has autonomous mode/
    );
    assert.match(await look(root), /run: .*preflight --autonomous --id night-1 packages\/core/);
    await refused(root, [...start, "night-1"], /it is for another scope/);
    await refused(root, [...start, "night-2", "packages/core"], /no grant/);
    await ok(root, ...start, "night-1", "packages/core");
    assert.match(await look(root), /autonomous: granted at/);
});

test("agents of an autonomous audit are kept inside the repository, where nothing prompts", async () => {
    const { root } = await fixture("approval");
    const use = (tool, tool_input, agent = "refactoring-architect") =>
        verdict(
            hook(
                tool === "Read" ? "read-allow" : "search-guard",
                {
                    ...write(agent, "x"),
                    tool_name: tool,
                    tool_input,
                },
                root
            )
        ).decision;
    const outside = [
        ["Read", { file_path: join(HOME, "notes.txt") }],
        ["Glob", { pattern: "*", path: dirname(root) }],
        ["Glob", { pattern: "../**/*.json" }],
        ["Glob", { pattern: `${dirname(root)}/*` }],
        ["Grep", { pattern: "x", path: HOME }],
    ];
    for (const [tool, input] of outside) assert.equal(use(tool, input), "pass", "no grant");
    granted(root);
    for (const [tool, input] of outside)
        assert.equal(use(tool, input), "deny", JSON.stringify(input));
    assert.equal(use(...outside[0], null), "pass", "the operator's session is left alone");
    assert.equal(use("Read", { file_path: join(root, FORMAT) }), "pass");
    assert.equal(use("Grep", { pattern: "x" }), "pass");
    assert.equal(use("Glob", { pattern: "packages/**/*.mjs" }), "pass");
    const schema = join(import.meta.dirname, "..", "schemas", "plan.schema.json");
    assert.equal(use("Read", { file_path: schema }), "allow");
});

// The plan

test("a plan is approved by delegation: a subset, bound to the plan, never as the operator's", async () => {
    const { root } = await fixture("approval");
    granted(root);
    const status = await look(root);
    assert.match(status, /agent: refactor:refactoring-decider \| model: \w+ \| effort: \w+/);
    assert.doesNotMatch(status, /digest /);
    const path = join(root, PLAN_DECISION);
    assert.equal(
        verdict(hook("write-guard", write("refactoring-decider", path), root)).decision,
        "allow"
    );
    for (const role of ["refactoring-architect", "refactoring-verifier", null])
        assert.equal(verdict(hook("write-guard", write(role, path), root)).decision, "deny");
    await planDecision(root);
    assert.match(await ok(root, "decide"), /approved by delegation: WP1, WP6 \(digest/);
    const record = JSON.parse(readFileSync(recordFile(root, AUDIT_ID, HOME), "utf8"));
    assert.deepEqual(record.workPackages, ["WP1", "WP6"]);
    assert.equal(record.delegated.reason, "Small, clear and covered by the tests.");
    const kinds = state(root).delegated.map(({ kind, subject }) => `${kind} ${subject}`);
    assert.ok(kinds.includes("approve plan") && kinds.includes("settle-conflict C1"));
    assert.ok(kinds.includes("leave-out WP2"));
    assert.match(await look(root), /approval: recorded by delegation for digest/);
    // Run again after a crash: the same approval, not a second one
    assert.match(await ok(root, "decide"), /approved already/);
    await ok(root, "advance");
    assert.equal(state(root).stage, "implementation");
});

test("a plan decision that is stale, forged or incomplete is refused and asked for again", async () => {
    const { root } = await fixture("approval");
    granted(root);
    const cases = [
        [(d) => (d.planHash = "0".repeat(64)), /judges another plan/],
        [(d) => d.workPackages.pop(), /work package WP6 must be decided exactly once/],
        [(d) => (d.conflicts = []), /conflict C1 must be decided exactly once/],
        [(d) => (d.workPackages[0].verifiable = false), /WP1 is approved with verifiable false/],
        [approveOnly(), /nothing is left approved/],
        [approveOnly("WP3"), /nothing is left approved/],
        [approveOnly("WP4"), /not the option chosen for conflict C1/],
        [(d) => (d.extra = 1), /extra/],
    ];
    for (const [change, reason] of cases) {
        await planDecision(root, change);
        await refused(root, ["decide"], reason);
        assert.match(await look(root), /agent: refactor:refactoring-decider/);
    }
    // Written by another role: the read log shows it
    const document = await planDecision(root);
    // Real agents never write in the same millisecond, by which the log is ordered
    await new Promise((done) => setTimeout(done, 5));
    writeAs(root, "refactoring-architect", PLAN_DECISION, document);
    await refused(root, ["decide"], /must be written by/);
    await new Promise((done) => setTimeout(done, 5));
    // The plan changes after the decision
    await planDecision(root);
    editJson(root, `${AUDIT_REL}/plan.json`, (plan) => (plan.workPackages[0].title += "!"));
    await refused(root, ["decide"], /.+/);
    assert.equal(existsSync(recordFile(root, AUDIT_ID, HOME)), false);
});

test("a package that depends on one left out is left out too", () => {
    const document = {
        outcome: "approve",
        workPackages: PLAN.workPackages.map(({ id }) => ({
            id,
            decision: ["WP1", "WP3"].includes(id) ? "approve" : "leave-out",
            reason: "x",
            withinPaths: true,
            verifiable: true,
            worthTheRisk: true,
        })),
        conflicts: [{ id: "C1", initiativeId: null, reason: "x" }],
    };
    const { problems, initiatives, leftOut } = judgePlanDecision(PLAN, document);
    assert.deepEqual(problems, []);
    assert.deepEqual(initiatives, ["I1"]);
    assert.deepEqual(
        leftOut.find(({ id }) => id === "WP3"),
        { id: "WP3", reason: "depends on WP2, which is left out", by: "rule" }
    );
});

test("a plan is declined by delegation, and the audit closes saying so", async () => {
    const { root } = await fixture("approval");
    granted(root);
    await planDecision(root, (d) => {
        d.outcome = "decline";
        d.reason = "Nothing here is worth its risk.";
    });
    assert.match(await ok(root, "decide"), /declined by delegation/);
    await ok(root, "advance");
    await ok(root, "report");
    const report = readFileSync(join(root, AUDIT_REL, "report.md"), "utf8");
    assert.match(report, /declined as a whole by delegation/);
    assert.match(report, /## Delegated decisions/);
    assert.doesNotMatch(report, /The operator declined/);
    assert.match(await ok(root, "advance"), /close → closed/);
    assert.equal(existsSync(grantFile(root, AUDIT_ID, HOME)), false, "the grant ends with it");
    await refused(root, ["decide"], /no audit is open/);
});

test("revoking voids an approval by delegation until the operator types the digest", async () => {
    const root = await delegated();
    const { digest } = JSON.parse(readFileSync(recordFile(root, AUDIT_ID, HOME), "utf8"));
    type(root, `/refactor:revoke ${AUDIT_ID}`);
    removeDeadExport(root);
    await refused(root, ["package", "check"], /approved by delegation and the grant .* no longer/);
    assert.equal(
        verdict(
            hook("write-guard", write("refactoring-implementer", join(root, FORMAT), "Edit"), root)
        ).decision,
        "deny"
    );
    blocked(type(root, `/refactor:approve ${"0".repeat(16)}`), /.+/);
    const { output } = type(root, `/refactor:approve ${digest}`);
    assert.match(output.systemMessage, /approved digest/);
    assert.match(await look(root), /by delegation \(confirmed by the operator\)/);
    await ok(root, "package", "check");
});

// The work packages

test("a failed package goes back on a delegated retry, then is committed, and the records say so", async () => {
    const root = await delegated();
    const diffHash = await round(root, "fail");
    const status = await look(root);
    assert.match(status, /decision on work package WP1 after failure 1 of at most 3/);
    assert.doesNotMatch(status, /refactoring-implementer|\/refactor:drop/);
    const path = join(root, decisionRel(1));
    assert.equal(
        verdict(hook("write-guard", write("refactoring-decider", path), root)).decision,
        "allow"
    );
    assert.equal(
        verdict(hook("write-guard", write("refactoring-implementer", path), root)).decision,
        "deny"
    );
    packageDecision(root, 1, diffHash, { outcome: "retry" });
    await refused(root, ["decide"], /a retry needs instructions/);
    packageDecision(root, 1, diffHash, { outcome: "retry", instructions: "Remove its comment." });
    assert.match(await ok(root, "decide"), /WP1 goes back to the implementer/);
    assert.match(await look(root), /refactoring-implementer[\s\S]*Remove its comment\./);
    writeFileSync(join(root, FORMAT), `${readFileSync(join(root, FORMAT), "utf8")}// revised\n`);
    await round(root, "pass");
    assert.equal(entryOf(root, "WP1").status, "verified");
    const message = git(root, "log", "-1", "--format=%B");
    assert.match(message, /Approved by delegation in an autonomous audit, not by a person/);
    assert.ok(message.split("\n").every((line) => line.length <= 72));
    // The next package carries on without anybody
    await ok(root, "advance");
    await ok(root, "package", "start");
    requestDeadFileDeletion(root);
    await ok(root, "package", "check");
    assert.equal(state(root).activeWorkPackage, "WP6");
});

test("an overrule by delegation commits the change against the verifier, and says who decided", async () => {
    const root = await delegated();
    const diffHash = await round(root, "fail");
    packageDecision(root, 1, diffHash, {
        outcome: "overrule",
        reason: "The criterion is wider than the finding.",
        kind: "scope",
        followUps: ["Narrow the criterion next time."],
    });
    assert.match(await ok(root, "decide"), /overruled by delegation/);
    await ok(root, "package", "check");
    await ok(root, "advance");
    assert.match(await ok(root, "package", "settle"), /overruled by delegation/);
    assert.match(git(root, "log", "-1", "--format=%B"), /fail was overruled by delegation: The/);
    assert.equal(entryOf(root, "WP1").overruled.delegated, true);
});

test("what an overrule by delegation can never be", () => {
    const entry = {
        id: "WP1",
        failedBy: "verification",
        verificationFailures: 1,
        checks: [{ exitCode: 0 }, { exitCode: null }],
    };
    const verified = { outcome: "fail", ...SAFE };
    const diff = "diff --git a/src/list.mjs b/src/list.mjs\n";
    const document = { outcome: "overrule", kind: "wording", fixWithinPaths: false };
    const judge = (over = {}) =>
        judgePackageDecision(
            { ...document, ...over.document },
            {
                entry: { ...entry, ...over.entry },
                verification: { ...verified, ...over.verification },
                diff: over.diff ?? diff,
            }
        ).join("; ");
    assert.equal(judge(), "");
    assert.match(judge({ entry: { failedBy: "checks" } }), /a verifier did not fail it/);
    assert.match(judge({ entry: { checks: [{ exitCode: 1 }] } }), /a check of the project fails/);
    assert.match(judge({ entry: { checks: [{ exitCode: null }] } }), /none of .* checks ran/);
    assert.match(judge({ verification: { outcome: "blocked" } }), /could not judge/);
    assert.match(judge({ verification: { regressions: ["x"] } }), /found a regression/);
    assert.match(judge({ verification: { doubts: undefined } }), /did not say whether/);
    assert.match(judge({ document: { kind: "defect" } }), /kind defect/);
    assert.match(judge({ document: { kind: "unclear" } }), /kind unclear/);
    for (const path of ["src/auth/x.ts", "supabase/migrations/1.sql", "lib/dietaryRules.ts"])
        assert.match(judge({ diff: `diff --git a/${path} b/${path}\n` }), /sensitive area/, path);
    assert.deepEqual(sensitiveFiles(["src/author.ts", "src/enrolment.ts"]), []);
    assert.match(
        judge({
            document: { outcome: "retry", fixWithinPaths: true, instructions: "x" },
            entry: { verificationFailures: MAX_FAILURES },
        }),
        /the maximum/
    );
    assert.match(judge({ document: { outcome: "retry", instructions: "x" } }), /fixWithinPaths/);
});

test("a forbidden overrule is refused by the CLI, not only in theory", async () => {
    const root = await delegated();
    const diffHash = await round(root, "fail", { regressions: ["The export is loaded by name."] });
    assert.match(await look(root), /overrule is not possible: the verifier found a regression/);
    packageDecision(root, 1, diffHash, { outcome: "overrule" });
    await refused(root, ["decide"], /cannot be overruled: the verifier found a regression/);
    packageDecision(root, 1, "0".repeat(64), { outcome: "drop" });
    await refused(root, ["decide"], /judges another change/);
    packageDecision(root, 1, diffHash, { outcome: "drop" });
    assert.match(await ok(root, "decide"), /dropped by delegation: WP1/);
    assert.match(await look(root), /run: .*package drop/);
    await ok(root, "package", "drop");
    assert.match(readFileSync(join(root, FORMAT), "utf8"), /formatLegacyDate/);
    assert.equal(entryOf(root, "WP1").dropped.delegated, true);
    assert.match(await look(root), /run: .*package start/, "the audit goes on");
});

test("lost coverage and a doubt about a sensitive area are dropped without asking anybody", async () => {
    for (const [extra, reason] of [
        [
            { lostTests: [{ test: "keeps the default", survivor: null }] },
            /without a named surviving/,
        ],
        [{ doubts: [{ area: "allergens", reason: "default" }] }, /a doubt about allergens/],
    ]) {
        const root = await delegated();
        await round(root, "fail", extra);
        const status = await look(root);
        assert.match(status, /is to be given up/);
        assert.doesNotMatch(status, /refactoring-decider/);
        assert.match(await ok(root, "decide"), reason);
        assert.equal(state(root).delegated.at(-1).by, "rule");
    }
});

test("a verification must name what it is asked for, and cannot pass a loss", async () => {
    const root = (await fixture("repository")).root;
    const good = { ...verification("0".repeat(64)), ...SAFE };
    const diff = `diff --git a/t.test.mjs b/t.test.mjs\n-test("keeps the default", () => {\n`;
    assert.deepEqual(verificationProblems(root, good, ""), []);
    assert.match(verificationProblems(root, verification("0"), "")[0], /must be given/);
    assert.match(verificationProblems(root, good, diff)[0], /removes tests \(keeps the default\)/);
    const named = (survivor) => ({ ...good, lostTests: [{ test: "keeps the default", survivor }] });
    assert.match(verificationProblems(root, named(null), diff)[0], /it is a fail/);
    assert.match(
        verificationProblems(root, named({ path: "gone.mjs", test: "x" }), diff)[0],
        /gone\.mjs does not exist/
    );
    assert.deepEqual(verificationProblems(root, named({ path: FORMAT, test: "x" }), diff), []);
    assert.deepEqual(removedTests(`${diff}+test("keeps the default", async () => {\n`), []);
    assert.deepEqual(
        removedTests("diff --git a/a.test.ts b/a.test.ts\ndeleted file mode 100644\n"),
        ["a.test.ts"]
    );
});

test("failing checks: three attempts, then dropped with its dependents, and never overruled", async () => {
    const root = await delegated(approveOnly("WP2", "WP3", "WP6"), {
        name: "broken-check",
        configure: (config) =>
            config.checks.impacted.push({
                command: `node -e "process.exit(require('node:fs').existsSync('packages/core/src/chunk.mjs')?1:0)"`,
            }),
    });
    assert.equal(state(root).activeWorkPackage, "WP2");
    const chunk = "packages/core/src/chunk.mjs";
    for (let attempt = 1; attempt <= MAX_FAILURES; attempt += 1) {
        assert.match(await look(root, attempt), /refactoring-implementer/);
        mkdirSync(dirname(join(root, chunk)), { recursive: true });
        writeFileSync(join(root, chunk), `export const n = ${attempt};\n`);
        const { appendLog } = await import("../scripts/lib/readlog.mjs");
        appendLog(join(root, AUDIT_REL), {
            agent: "i",
            role: "refactoring-implementer",
            event: "write",
            path: chunk,
        });
        await refused(root, ["package", "check"], /.+/);
        assert.equal(entryOf(root, "WP2").checkFailures, attempt);
    }
    const checks = readFileSync(join(root, AUDIT_REL, "evidence/packages/WP2.checks.txt"), "utf8");
    assert.match(checks, /First run: a check failed[\s\S]*Second run of the same checks/);
    assert.match(await look(root, 9), /checks still fail on it/);
    assert.match(await ok(root, "decide"), /dropped by delegation: WP2, WP3/);
    await ok(root, "package", "drop");
    assert.equal(existsSync(join(root, chunk)), false);
    assert.equal(
        entryOf(root, "WP3").dropped.reason,
        "depends on WP2, which was dropped by delegation"
    );
    await ok(root, "package", "start");
    assert.equal(state(root).activeWorkPackage, "WP6");
});

// The limits

test("an agent that never delivers ends its work package, not the audit", async () => {
    const root = await delegated();
    for (let n = 1; n <= MAX_ISSUES; n += 1)
        assert.match(await look(root, n), /agent: refactor:refactoring-implementer/);
    // Looking twice in one round, or from outside, is not another attempt
    await look(root, MAX_ISSUES);
    for (let n = 0; n < 5; n += 1) await cli(root, "status");
    assert.equal(state(root).autonomous.issued[0].count, MAX_ISSUES);
    const status = await look(root, MAX_ISSUES + 1);
    assert.match(status, /run: .* decide/);
    assert.doesNotMatch(status, /stopped:/);
    assert.match(await ok(root, "decide"), /dropped by delegation: WP1 .*asked for 5 times/);
    await ok(root, "package", "drop");
    await ok(root, "package", "start");
    assert.equal(state(root).activeWorkPackage, "WP6");
    assert.match(await look(root, 20), /WP6/);
});

test("no usable plan decision stops the audit with a code, until the operator grants again", async () => {
    const { root } = await fixture("approval");
    granted(root);
    writeAs(root, "refactoring-decider", PLAN_DECISION, { nonsense: true });
    for (let n = 1; n <= MAX_ISSUES; n += 1) assert.doesNotMatch(await look(root, n), /stopped:/);
    assert.match(await look(root, MAX_ISSUES + 1), /stopped: no-plan-decision: /);
    assert.equal(state(root).autonomous.stopped.code, "no-plan-decision");
    // A new session that only resumes does not wake it
    type(root, "/refactor:audit");
    const status = await look(root, 50);
    assert.match(status, /stopped: no-plan-decision/);
    assert.doesNotMatch(status, /agent: /);
    const file = grantFile(root, AUDIT_ID, HOME);
    const before = readFileSync(file, "utf8");
    granted(root);
    assert.notEqual(readFileSync(file, "utf8"), before);
    assert.match(await look(root, 51), /agent: refactor:refactoring-decider/);
    // Typed once more while nothing is wrong, the grant stays the one it was
    const now = readFileSync(file, "utf8");
    assert.match(grant(root).output.systemMessage, /still has autonomous mode/);
    assert.equal(readFileSync(file, "utf8"), now);
});

test("changes no work package made stop the audit with their own code", async () => {
    const stray = await delegated();
    writeFileSync(join(stray, "packages/web/src/list.mjs"), "// by hand\n");
    assert.match(await look(stray, 1), /stopped: stray-changes: .*list\.mjs/);
    assert.match(readFileSync(join(stray, "packages/web/src/list.mjs"), "utf8"), /by hand/);
});

test("closing checks that fail are run twice, then the audit stops without closing", async () => {
    const root = await delegated(approveOnly("WP1"), {
        name: "closing",
        configure: (config) => {
            config.checks.full = [
                {
                    command: `node -e "process.exit(require('node:fs').readFileSync('${FORMAT}','utf8').includes('formatLegacyDate')?0:1)"`,
                },
            ];
        },
    });
    await round(root, "pass");
    await ok(root, "advance");
    assert.equal(state(root).stage, "close");
    for (const n of [1, 2]) {
        assert.match(await look(root, n), /run: .* report/);
        await ok(root, "report");
    }
    assert.match(await look(root, 3), /stopped: closing-checks-failed: /);
    assert.equal(state(root).stage, "close");
});

// The architect's plan, and a whole audit

test("a criterion that names a file outside its package's paths is found before the approval", () => {
    const plan = structuredClone(PLAN);
    const tracked = ["packages/core/src/format.mjs", "packages/web/src/list.mjs", "README.md"];
    assert.deepEqual(criteriaOutsidePaths(plan, tracked), []);
    plan.workPackages[0].acceptanceCriteria.push(
        "`packages/web/src/list.mjs` no longer imports it, nor does src/format.mjs."
    );
    assert.deepEqual(criteriaOutsidePaths(plan, tracked), [
        { id: "WP1", path: "packages/web/src/list.mjs" },
    ]);
    plan.workPackages[0].readOnlyPaths = ["packages/web/src/list.mjs"];
    assert.deepEqual(criteriaOutsidePaths(plan, tracked), []);
});

test("from the plan to closed without a person: a drop, a commit, a report that lists it all", async () => {
    const root = await delegated();
    const diffHash = await round(root, "fail");
    packageDecision(root, 1, diffHash, { reason: "A real defect.", kind: "defect" });
    await ok(root, "decide");
    await ok(root, "package", "drop");
    await ok(root, "package", "start");
    requestDeadFileDeletion(root);
    await ok(root, "package", "check");
    await ok(root, "advance");
    writeAs(root, "refactoring-verifier", `${AUDIT_REL}/verifications/WP6.verification.json`, {
        ...verification(entryOf(root, "WP6").diffHash, "pass", "WP6"),
        ...SAFE,
    });
    await ok(root, "package", "settle");
    await ok(root, "advance");
    await ok(root, "report");
    assert.match(await ok(root, "advance"), /close → closed/);
    const report = readFileSync(join(root, AUDIT_REL, "report.md"), "utf8");
    assert.match(report, /## Delegated decisions[\s\S]*Dropped \(failure 1\)[\s\S]*A real defect/);
    assert.match(report, /## Follow-ups[\s\S]*WP1[^\n]*was dropped[\s\S]*Look at the parser/);
    assert.match(report, /Work packages the operator dropped: none; verifiers overruled: none/);
    assert.match(git(root, "log", "-1", "--format=%B"), /made by delegation, not by a\nperson/);
    assert.equal(git(root, "status", "--porcelain"), "");
    const backlog = json(root, "docs/refactoring/backlog.json").items;
    assert.equal(backlog.find(({ title }) => /formatLegacyDate/.test(title)).status, "validated");
});

test("mustDrop asks for nothing while the package can still be saved", () => {
    const entry = { id: "WP1", failedBy: "verification", verificationFailures: 1 };
    assert.equal(mustDrop(entry, { outcome: "fail", ...SAFE }), null);
    assert.equal(mustDrop({ ...entry, failedBy: "checks", checkFailures: 1 }, null), null);
    assert.match(mustDrop({ ...entry, failedBy: "checks", checkFailures: 2 }, null), /3 times/);
    assert.equal(mustDrop(entry, null, { workPackageId: "WP1", reason: "stuck" }), "stuck");
});
