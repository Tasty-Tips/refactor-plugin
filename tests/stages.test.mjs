/**
 * The audit's bookkeeping, on the fixture audit: every stage transition is refused when its
 * artifacts are missing, invalid or not what the read log and git say (D11, exit criteria 5
 * and 9), a resumed or repeated command never duplicates anything, and the plan digest binds
 * exactly what an approval covers (D7).
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";

import {
    FINDINGS_A1,
    FINDINGS_A2,
    PLAN,
    REVIEW_A1,
    REVIEW_A2,
    logImplementerEdit,
    removeDeadExport,
    verification,
    writeAs,
} from "../evals/lib/scaffold.mjs";
import { recordFile } from "../scripts/lib/approval.mjs";
import { pathProblem, planDigest } from "../scripts/lib/plan.mjs";
import { appendLog } from "../scripts/lib/readlog.mjs";
import {
    AUDIT_ID,
    AUDIT_REL,
    HOME,
    cleanup,
    cli,
    editJson,
    editState,
    fixture,
    hook,
} from "./helpers/fixture.mjs";

after(cleanup);

const git = (root, ...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const state = (root) => JSON.parse(readFileSync(join(root, AUDIT_REL, "state.json"), "utf8"));
const A1 = `${AUDIT_REL}/discoveries/A1-quality.findings.json`;
const refused = async (root, command, message) => {
    const { code, err } = await cli(root, ...command);
    assert.equal(code, 1, `${command.join(" ")} should be refused`);
    assert.match(err, message);
};

test("the canned audit passes every gate, commits both approved work packages (one deletes a file) and closes", async () => {
    const { root } = await fixture("closed");
    assert.equal(state(root).stage, "closed");
    assert.deepEqual(
        state(root).history.map(({ to }) => to),
        [
            "reconnaissance",
            "discovery",
            "review",
            "consolidation",
            "approval",
            "implementation",
            "verification",
            "implementation",
            "verification",
            "close",
            "closed",
        ]
    );
    assert.match(
        git(root, "log", "-1", "--format=%s", "HEAD~2"),
        /^refactor: Delete formatLegacyDate \(fixture-1 WP1\)$/
    );
    const changed = (commit) =>
        git(root, "show", "--name-status", "--format=", commit)
            .split("\n")
            .filter((line) => !line.split("\t")[1].startsWith("docs/"));
    assert.deepEqual(changed("HEAD~2"), ["M\tpackages/core/src/format.mjs"]);
    // The second work package deletes a file, which only the CLI can do, on the implementer's request
    assert.match(git(root, "log", "-1", "--format=%s", "HEAD~1"), /\(fixture-1 WP6\)$/);
    assert.deepEqual(changed("HEAD~1"), ["D\tpackages/web/src/legacy-table.mjs"]);
    assert.equal(state(root).workPackages[1].fileRequests, 1);
    // The close is one more commit, of the audit's folder and the backlog only
    assert.equal(git(root, "log", "-1", "--format=%s"), "refactor: close audit fixture-1");
    assert.deepEqual(
        git(root, "show", "--name-only", "--format=", "HEAD")
            .split("\n")
            .filter((path) => !path.startsWith("docs/refactoring/")),
        []
    );
    assert.equal(git(root, "status", "--porcelain"), "", "nothing is left uncommitted");
    assert.match(
        readFileSync(join(root, AUDIT_REL, "report.md"), "utf8"),
        /\| A1-quality-F3 \|.*\| reject \(contradicted-by-code\) \|/
    );
    const status = (await cli(root, "status")).out;
    assert.match(status, /^audit: none open \(closed: fixture-1\)$/m);
    assert.doesNotMatch(status, /run: .* preflight/, "a closed audit does not start a new one");
    // The approval is retired with the audit
    const record = recordFile(root, AUDIT_ID, HOME);
    assert.equal(existsSync(record), false);
});

const BLOCKED = [
    ["discovery", /A1-quality\.findings\.json: missing\n.*A2-domain\.findings\.json: missing/],
    ["review", /reviews\/A1-quality\.review\.json: missing/],
    ["consolidation", /plan\.json: missing/],
    ["approval", /no approval: the operator has not typed/],
    ["implementation", /work package WP1 is not implemented and checked yet/],
    ["verification", /work package WP1 is not verified and settled yet/],
    ["close", /the closing checks and the report are missing/],
];

for (const [point, message] of BLOCKED) {
    test(`the ${point} gate is refused while its artifact is missing`, async () => {
        const { root } = await fixture(point);
        await refused(root, ["advance"], message);
        assert.equal(state(root).stage, point);
    });
}

test("the reconnaissance gate is refused without an inventory, and with one that is not what git lists", async () => {
    const { root } = await fixture("repository");
    assert.equal((await cli(root, "preflight", "--id", AUDIT_ID)).code, 0);
    assert.equal((await cli(root, "advance")).code, 0);
    await refused(root, ["advance"], /inventory\.json: missing\n.*assignments\.json: missing/);
    assert.match((await cli(root, "status")).out, /run: node ".*cli\.mjs" inventory$/m);
    assert.equal((await cli(root, "inventory")).code, 0);
    editJson(root, `${AUDIT_REL}/inventory.json`, (inventory) => inventory.files.pop());
    await refused(
        root,
        ["advance"],
        /files missing from the inventory: packages\/web\/test\/sort\.test\.mjs/
    );
    assert.equal((await cli(root, "inventory")).code, 0, "the inventory command restores it");
    // What a file is decides which methods apply to it: not something to edit either
    editJson(
        root,
        `${AUDIT_REL}/inventory.json`,
        (inventory) =>
            (inventory.files.find(({ category }) => category === "source").category = "asset")
    );
    await refused(
        root,
        ["advance"],
        /the inventory is not what the repository and the config give/
    );
    await cli(root, "inventory");
    editJson(
        root,
        `${AUDIT_REL}/assignments.json`,
        ({ assignments }) => (assignments[0].scope = ["packages/core"])
    );
    await refused(
        root,
        ["advance"],
        /the assignments are not the ones the plugin derives[^]*files in no assignment: [^\n]*package\.json \(architecture-analysis\)/
    );
    await cli(root, "inventory");
    const list = join(root, AUDIT_REL, "assignments/A1-quality.files.txt");
    writeFileSync(list, readFileSync(list, "utf8").replace(/^packages\/cli\/.*\n/gm, ""));
    await refused(
        root,
        ["advance"],
        /A1-quality\.files\.txt is not the file list of assignment A1-quality/
    );
    await cli(root, "inventory");
    assert.equal((await cli(root, "advance")).code, 0);
});

test("a later gate still refuses when an earlier artifact has become invalid", async () => {
    const { root } = await fixture("consolidation");
    editJson(root, A1, (findings) => delete findings.status);
    await refused(
        root,
        ["advance"],
        /A1-quality\.findings\.json: \(document\): must have required property 'status'/
    );
    writeFileSync(join(root, A1), "{ not json");
    await refused(root, ["advance"], /not valid JSON/);
});

test("discovery is refused when a file is left out of the coverage, and says which", async () => {
    const { root } = await fixture("discovery");
    const partial = structuredClone(FINDINGS_A1);
    partial.coverage.find(({ method }) => method === "dead-code-analysis").paths = [
        "package.json",
        "packages/app",
        "packages/core",
        "packages/server",
        "packages/text",
        "packages/web",
    ];
    partial.evidenceRequests = [];
    writeAs(root, "quality-specialist", A1, partial);
    const a2 = await fixture("review");
    writeFileSync(
        join(root, AUDIT_REL, "discoveries/A2-domain.findings.json"),
        readFileSync(join(a2.root, AUDIT_REL, "discoveries/A2-domain.findings.json"))
    );
    appendLog(join(root, AUDIT_REL), {
        agent: "x",
        role: "domain-specialist",
        event: "write",
        path: `${AUDIT_REL}/discoveries/A2-domain.findings.json`,
    });
    await refused(
        root,
        ["coverage"],
        /unaccounted: packages\/cli\/package\.json \(A1-quality, dead-code-analysis\)/
    );
    await refused(root, ["advance"], /coverage does not account for: .*packages\/cli/);
    // The specialist whose coverage it is gets the next step, with what it left out
    const status = (await cli(root, "status")).out;
    assert.match(status, /agent: refactor:quality-specialist/);
    assert.doesNotMatch(status, /agent: refactor:domain-specialist/);
    assert.match(
        status,
        /- your coverage leaves out \d+ file-and-method pairs, among them .*packages\/cli\/package\.json \(dead-code-analysis\)/
    );
});

test("coverage counts a file as examined only when the read log shows it was opened", async () => {
    const { root } = await fixture("review");
    assert.match(
        (await cli(root, "coverage")).out,
        /508 file-and-method cells .*\n {2}examined: 503\n {2}not-applicable: 5$/
    );
    const dir = join(root, AUDIT_REL, "read-log");
    for (const file of readdirSync(dir)) {
        const kept = readFileSync(join(dir, file), "utf8")
            .split("\n")
            .filter((line) => !line.includes('"read"'));
        writeFileSync(join(dir, file), kept.join("\n"));
    }
    assert.match(
        (await cli(root, "coverage")).out,
        /covered-indirectly: 503\n {2}not-applicable: 5/
    );
    const derived = JSON.parse(readFileSync(join(root, AUDIT_REL, "coverage.json"), "utf8"));
    assert.deepEqual(derived.totals, {
        files: 57,
        excluded: 0,
        cells: 508,
        claimedNotOpened: 503,
        byStatus: { "covered-indirectly": 503, "not-applicable": 5 },
    });
});

test("an artifact counts only when the right role wrote it and its author saw nothing it must not", async () => {
    const byHand = await fixture("review");
    rmSync(join(byHand.root, AUDIT_REL, "read-log"), { recursive: true });
    await refused(
        byHand.root,
        ["advance"],
        /A1-quality\.findings\.json: must be written by a quality-specialist agent \(the read log shows: no agent\. If an agent did write it, the plugin's hooks were off/
    );

    const peeked = await fixture("consolidation");
    appendLog(join(peeked.root, AUDIT_REL), {
        agent: "fixture-findings-reviewer-A1-quality",
        role: "findings-reviewer",
        event: "read",
        path: `${AUDIT_REL}/discoveries/A2-domain.findings.json`,
    });
    await refused(
        peeked.root,
        ["advance"],
        /A1-quality\.review\.json: its author opened .*A2-domain\.findings\.json, which it must not see/
    );

    const wrongRole = await fixture("consolidation");
    appendLog(join(wrongRole.root, AUDIT_REL), {
        agent: "y",
        role: "quality-specialist",
        event: "write",
        path: `${AUDIT_REL}/reviews/A1-quality.review.json`,
    });
    await refused(wrongRole.root, ["advance"], /must be written by a findings-reviewer agent/);
});

test("the review gate wants exactly one decision per finding", async () => {
    const { root } = await fixture("consolidation");
    editJson(root, `${AUDIT_REL}/reviews/A1-quality.review.json`, (review) => {
        review.decisions[1].findingId = "A1-quality-F1";
        review.decisions[2].decision = "merge";
        review.decisions[2].mergeInto = "A1-quality-F9";
        delete review.decisions[2].rejectionReason;
    });
    await refused(
        root,
        ["advance"],
        /finding A1-quality-F1 is decided twice\n.*no decision on finding A1-quality-F2\n.*merged into A1-quality-F9, which is not an accepted finding/
    );
});

test("a resumed audit is refused on another plugin version, config, branch or changed source", async () => {
    const version = await fixture("discovery");
    editState(version.root, (s) => (s.pluginVersion = "9.9.9"));
    await refused(
        version.root,
        ["advance"],
        /the audit ran on plugin 9\.9\.9, this is \d+\.\d+\.\d+: resume on the same version\n.*preflight\.json names another plugin version than the audit's state/
    );

    const config = await fixture("discovery");
    editJson(
        config.root,
        ".claude/refactor.config.json",
        (c) => (c.exclude = [{ path: "README.md", reason: "x" }])
    );
    await refused(config.root, ["advance"], /the project config changed since the audit started/);

    const source = await fixture("review");
    writeFileSync(join(source.root, "packages/core/src/format.mjs"), "export const x = 1;\n");
    await refused(
        source.root,
        ["advance"],
        /source changed before any work was approved: packages\/core\/src\/format\.mjs/
    );

    const branch = await fixture("review");
    git(branch.root, "switch", "-q", "-c", "elsewhere");
    await refused(
        branch.root,
        ["advance"],
        /the audit runs on branch refactor\/fixture-1, this is elsewhere/
    );
});

test("repeating or resuming a command creates nothing twice", async () => {
    const { root } = await fixture("repository");
    await cli(root, "preflight", "--id", AUDIT_ID);
    const again = await cli(root, "preflight");
    assert.match(again.out, /audit fixture-1 is already open at stage preflight: continue it/);
    assert.deepEqual(readdirSync(join(root, "docs/refactoring/audits")), [AUDIT_ID]);
    await cli(root, "advance");
    await cli(root, "inventory");
    const written = () =>
        ["inventory.json", "assignments.json", "assignments/A1-quality.files.txt"].map((name) =>
            readFileSync(join(root, AUDIT_REL, name), "utf8")
        );
    const first = written();
    await cli(root, "inventory");
    assert.deepEqual(written(), first);
    assert.deepEqual(
        JSON.parse(first[1]).assignments.map(({ id }) => id),
        ["A1-quality", "A2-domain"]
    );
    assert.deepEqual(readdirSync(join(root, AUDIT_REL, "assignments")), [
        "A1-quality.files.txt",
        "A2-domain.files.txt",
    ]);

    // After its stage the inventory is fixed: the command writes nothing that is there
    const later = await fixture("review");
    const fixed = () =>
        ["inventory.json", "assignments.json", "reconnaissance/change-frequency.txt"].map((name) =>
            readFileSync(join(later.root, AUDIT_REL, name), "utf8")
        );
    const settled = fixed();
    assert.match(
        (await cli(later.root, "inventory")).out,
        /reconnaissance evidence restored: nothing was missing/
    );
    assert.deepEqual(fixed(), settled);
    await refused(later.root, ["evidence"], /belongs to discovery/);
    const before = git(later.root, "status", "--porcelain");
    await cli(later.root, "status");
    await cli(later.root, "status");
    assert.equal(git(later.root, "status", "--porcelain"), before, "status changes nothing");

    const approved = await fixture("implementation");
    assert.match((await cli(approved.root, "package", "start")).out, /active work package: WP1/);
    const [picked] = state(approved.root).workPackages;
    assert.deepEqual(
        [picked.id, picked.status, Number.isNaN(Date.parse(picked.startedAt))],
        ["WP1", "active", false]
    );

    const plan = await fixture("approval");
    assert.match((await cli(plan.root, "digest")).out, new RegExp(`Digest: ${plan.digest}`));
    assert.equal(
        (await fixture("approval")).digest,
        plan.digest,
        "the same audit always gives the same digest"
    );
});

test("evidence requests are served from the CLI's own catalogue, once, and never as given", async () => {
    const served = await fixture("review");
    const evidence = readFileSync(
        join(served.root, AUDIT_REL, "evidence/A1-quality/E1.txt"),
        "utf8"
    );
    assert.match(
        evidence,
        /command: git log .* --follow -- packages\/web\/src\/list\.mjs\n\n\w+ 2026-01-01 Fixture: Initial commit/
    );

    const { root } = await fixture("discovery");
    const request = (requests) => {
        const findings = structuredClone(FINDINGS_A1);
        findings.status = "needs-evidence";
        findings.evidenceRequests = requests;
        writeAs(root, "quality-specialist", A1, findings);
    };
    // A request that cannot be served is answered with the reason, so the stage goes on
    const answer = (id) =>
        readFileSync(join(root, AUDIT_REL, `evidence/A1-quality/${id}.txt`), "utf8");
    request([{ id: "E1", kind: "symbol-history", reason: "x" }]);
    assert.match(
        (await cli(root, "evidence")).out,
        /refused: .*evidence request E1: a symbol-history request names a symbol/
    );
    assert.match(answer("E1"), /^refused: .*names a symbol/m);
    request([
        { id: "E1", kind: "symbol-history", reason: "x" },
        { id: "E2", kind: "file-history", path: ":(exclude)packages", reason: "x" },
        { id: "E3", kind: "symbol-history", symbol: "chunk", reason: "x" },
    ]);
    const { code, out } = await cli(root, "evidence");
    assert.equal(code, 0);
    assert.match(out, /refused: .*:\(exclude\)packages is not a tracked file/);
    assert.match(out, /served: .*evidence\/A1-quality\/E3\.txt/);
    assert.doesNotMatch(out, /E1/, "an answered request is not answered again");
    assert.match(answer("E3"), /command: git log/);
    assert.match((await cli(root, "evidence")).out, /served: nothing/);
    const status = (await cli(root, "status")).out;
    assert.match(status, /A1-quality\.findings\.json: status is needs-evidence, not complete/);
    assert.match(status, /agent: refactor:quality-specialist/, "the specialist is asked again");
    assert.doesNotMatch(status, /is not served yet/);
});

const BAD_PLANS = [
    [
        "a rejected finding",
        (plan) => plan.initiatives[0].findingIds.push("A1-quality-F3"),
        /finding A1-quality-F3 was not accepted in review \(reject\)/,
    ],
    [
        "an unknown finding",
        (plan) => plan.initiatives[0].findingIds.push("A1-quality-F9"),
        /finding A1-quality-F9 does not exist/,
    ],
    [
        "a report-only finding in an initiative",
        (plan) => plan.initiatives[0].findingIds.push("A1-quality-F7"),
        /initiative I1: finding A1-quality-F7 is report-only and cannot be planned/,
    ],
    [
        "a report-only finding in a work package",
        (plan) => plan.workPackages[0].findingIds.push("A1-quality-F7"),
        /work package WP1: finding A1-quality-F7 is report-only and cannot be carried out/,
    ],
    [
        "a work package that names no finding",
        (plan) => (plan.workPackages[0].findingIds = []),
        /plan\.json: \/workPackages\/0\/findingIds: must NOT have fewer than 1 items/,
    ],
    [
        "a work package answering an unknown finding",
        (plan) => plan.workPackages[0].findingIds.push("A1-quality-F9"),
        /work package WP1: finding A1-quality-F9 does not exist/,
    ],
    [
        "a work package answering a rejected finding",
        (plan) => plan.workPackages[0].findingIds.push("A1-quality-F3"),
        /work package WP1: finding A1-quality-F3 was not accepted in review \(reject\)/,
    ],
    [
        "a work package answering another initiative's finding",
        (plan) => plan.workPackages[0].findingIds.push("A1-quality-F2"),
        /work package WP1: finding A1-quality-F2 is not one of initiative I1/,
    ],
    [
        "a finding no work package answers",
        (plan) => plan.initiatives[0].findingIds.push("A1-quality-F6"),
        /initiative I1: finding A1-quality-F6 is in none of its work packages/,
    ],
    [
        "a report-only finding deferred",
        (plan) => plan.deferred.push({ findingId: "A1-quality-F7", reason: "Later." }),
        /deferred finding A1-quality-F7 is report-only: the report lists it, the plan does not/,
    ],
    [
        "an unknown finding deferred",
        (plan) => plan.deferred.push({ findingId: "A1-quality-F9", reason: "Later." }),
        /deferred finding A1-quality-F9 does not exist/,
    ],
    [
        "an accepted finding dropped",
        (plan) => (plan.initiatives[1].findingIds = ["A1-quality-F1"]),
        /accepted finding A1-quality-F2 is in no initiative and not deferred/,
    ],
    [
        "an unknown dependency",
        (plan) => plan.workPackages[0].dependsOn.push("WP9"),
        /depends on WP9, which does not exist/,
    ],
    [
        "a dependency cycle",
        (plan) => plan.workPackages[1].dependsOn.push("WP3"),
        /depend on each other in a cycle/,
    ],
    [
        "a path that is not source",
        (plan) => plan.workPackages[0].paths.push("docs/refactoring/audits/x.json"),
        /is not source the audit may change/,
    ],
    [
        "a path wide enough to hold the audit's own files",
        (plan) => plan.workPackages[0].paths.push("docs"),
        /work package WP1: docs contains docs\/refactoring, which the audit may not change/,
    ],
    [
        "the whole repository as a path",
        (plan) => plan.workPackages[0].paths.push("./"),
        /work package WP1: \.\/ is the whole repository/,
    ],
    [
        "an initiative without work",
        (plan) => (plan.workPackages = plan.workPackages.slice(0, 1)),
        /initiative I2 has no work package/,
    ],
    [
        "a duplicate work package",
        (plan) => plan.workPackages.push(plan.workPackages[0]),
        /work package WP1 occurs twice/,
    ],
];

for (const [name, breakIt, message] of BAD_PLANS) {
    test(`a plan with ${name} is refused`, async () => {
        const { root } = await fixture("approval");
        editJson(root, `${AUDIT_REL}/plan.json`, breakIt);
        await refused(root, ["digest"], message);
    });
}

test("a report-only finding cannot enter a plan", async () => {
    const { root } = await fixture("approval");
    editJson(root, A1, (findings) =>
        Object.assign(findings.findings[0], { type: "report-only", severity: "low" })
    );
    await refused(
        root,
        ["digest"],
        /initiative I1: finding A1-quality-F1 is report-only and cannot be planned/
    );
    await refused(
        root,
        ["digest"],
        /work package WP1: finding A1-quality-F1 is report-only and cannot be carried out/
    );
});

test("a selection must hold together: every work package it depends on is selected", async () => {
    const { root } = await fixture("approval");
    const other = await cli(root, "digest", "--select", "I2");
    assert.match(other.out, /WP2 \(I2\).*\n(.*\n)*.*WP3 \(I2\)/);
    assert.match(
        other.out,
        /Only the operator can approve this, by typing: \/refactor:approve [0-9a-f]{16}$/
    );
    await refused(root, ["digest", "--select", "I9"], /initiative I9 is not in the plan/);
    editJson(root, `${AUDIT_REL}/plan.json`, (plan) => plan.workPackages[0].dependsOn.push("WP2"));
    await refused(
        root,
        ["digest", "--select", "I1"],
        /work package WP1 depends on WP2 \(initiative I2\), which is not selected/
    );
    assert.equal((await cli(root, "digest", "--select", "I1,I2")).code, 0);
});

test("the digest changes with everything an approval binds and with nothing else", () => {
    const base = {
        auditId: AUDIT_ID,
        plan: PLAN,
        initiativeIds: ["I1"],
        baseCommit: "a".repeat(40),
        branch: "refactor/x",
    };
    const digest = planDigest(base);
    const withPlan = (change) => {
        const plan = structuredClone(PLAN);
        change(plan);
        return planDigest({ ...base, plan });
    };
    const changes = {
        "a path": withPlan((plan) => plan.workPackages[0].paths.push("README.md")),
        "an acceptance criterion": withPlan(
            (plan) => (plan.workPackages[0].acceptanceCriteria[1] = "Mostly pass")
        ),
        "the initiative's design": withPlan(
            (plan) => (plan.initiatives[0].chosenDesign = "Something else")
        ),
        "the plan version": withPlan((plan) => (plan.planVersion = 2)),
        "the selection": planDigest({ ...base, initiativeIds: ["I1", "I2"] }),
        "the base commit": planDigest({ ...base, baseCommit: "b".repeat(40) }),
        "the branch": planDigest({ ...base, branch: "main" }),
        "the audit": planDigest({ ...base, auditId: "another" }),
    };
    for (const [what, changed] of Object.entries(changes)) assert.notEqual(changed, digest, what);
    assert.equal(new Set(Object.values(changes)).size, Object.keys(changes).length);
    // What is left out is part of what the operator read: its title, group and deferral are bound
    const leftOut = {
        "an unselected title": withPlan(
            (plan) => (plan.initiatives[1].title = "Unselected, renamed")
        ),
        "an unselected recommendation": withPlan(
            (plan) => (plan.initiatives[1].recommended = true)
        ),
        "a deferral": withPlan((plan) =>
            plan.deferred.push({ findingId: "A1-quality-F9", reason: "Later" })
        ),
    };
    for (const [what, changed] of Object.entries(leftOut)) assert.notEqual(changed, digest, what);
    assert.equal(
        withPlan((plan) => (plan.initiatives[1].chosenDesign = "Unselected, redesigned")),
        digest,
        "the design of what is not selected is not approved, so not bound"
    );
    assert.equal(
        withPlan((plan) => plan.workPackages.reverse()),
        digest,
        "order in the file is not content"
    );
    assert.throws(
        () => withPlan((plan) => plan.workPackages[0].dependsOn.push("WP2")),
        /incoherent selection/
    );
});

test("a work package's check refuses a change outside its paths and a check that regressed", async () => {
    const { root } = await fixture("implementation");
    await refused(root, ["package", "check"], /nothing has changed inside its paths/);
    writeFileSync(join(root, "README.md"), "stray\n");
    await refused(root, ["package", "check"], /changes outside work package WP1: README\.md/);
    git(root, "checkout", "--", "README.md");
    const file = join(root, "packages/core/src/format.mjs");
    writeFileSync(file, readFileSync(file, "utf8").replace('"kB"', '"KB"'));
    // A change the plugin's hook never saw an implementer make is nobody's work
    await refused(
        root,
        ["package", "check"],
        /WP1: changed without a recorded edit by the implementer: packages\/core\/src\/format\.mjs\. Either the plugin's hooks were off/
    );
    logImplementerEdit(root, "packages/core/src/format.mjs");
    await refused(
        root,
        ["package", "check"],
        /check failed \(exit 1\) and passed at the baseline: node --test/
    );
    assert.equal(state(root).workPackages[0].status, "active");
    // The implementer is sent back to the check output; the same change is not checked again
    const status = (await cli(root, "status")).out;
    assert.match(status, /agent: refactor:refactoring-implementer/);
    assert.match(
        status,
        /the repository's checks, which passed before the audit, fail on it: read .*WP1\.checks\.txt/
    );
    // The same change may be checked again (the cause can lie outside it), with the same result
    await refused(root, ["package", "check"], /check failed \(exit 1\) and passed at the baseline/);
    git(root, "checkout", "--", "packages/core/src/format.mjs");
    removeDeadExport(root);
    assert.match((await cli(root, "package", "check")).out, /checked: WP1 stays inside its paths/);
    assert.match(
        readFileSync(join(root, AUDIT_REL, "evidence/packages/WP1.diff"), "utf8"),
        /^-export function formatLegacyDate/m
    );
    assert.equal((await cli(root, "advance")).code, 0);
});

test("a failing verification blocks the commit and sends the work package back", async () => {
    const { root } = await fixture("verification");
    const head = git(root, "rev-parse", "HEAD");
    const { diffHash } = state(root).workPackages[0];
    const record = `${AUDIT_REL}/verifications/WP1.verification.json`;
    await refused(root, ["package", "settle"], /WP1\.verification\.json: missing/);

    mkdirSync(join(root, AUDIT_REL, "verifications"));
    writeFileSync(join(root, record), JSON.stringify(verification(diffHash)));
    await refused(root, ["package", "settle"], /must be written by a refactoring-verifier agent/);
    writeAs(root, "refactoring-verifier", record, verification("0".repeat(64)));
    await refused(root, ["package", "settle"], /it judges another diff than the one checked/);
    writeAs(root, "refactoring-verifier", record, {
        ...verification(diffHash),
        criteria: verification(diffHash).criteria.slice(1),
    });
    await refused(root, ["package", "settle"], /2 acceptance criteria, 1 judged/);
    assert.equal(state(root).stage, "verification");

    writeAs(root, "refactoring-verifier", record, verification(diffHash, "fail"));
    // A fail is a result, not an error: the command reports it and the audit carries on
    const failed = await cli(root, "package", "settle");
    assert.equal(failed.code, 0, failed.err);
    assert.match(
        failed.out,
        /^settled: verification of WP1 is fail .*nothing is committed, the work package is back in implementation/
    );
    assert.equal(git(root, "rev-parse", "HEAD"), head);
    assert.deepEqual(
        [state(root).stage, state(root).workPackages[0]],
        [
            "implementation",
            {
                id: "WP1",
                startedAt: state(root).workPackages[0].startedAt,
                status: "active",
                checks: state(root).workPackages[0].checks,
                verificationFailures: 1,
                failedDiffHash: diffHash,
                failedBy: "verification",
            },
        ]
    );

    // The failed record is set aside, the implementer is sent back to it, and the same change is not checked again
    assert.equal(existsSync(join(root, record)), false);
    assert.equal(
        existsSync(join(root, AUDIT_REL, "verifications/WP1.failed-1.verification.json")),
        true
    );
    const status = (await cli(root, "status")).out;
    assert.match(status, /agent: refactor:refactoring-implementer/);
    assert.match(
        status,
        /an independent verification failed it: read .*WP1\.failed-1\.verification\.json/
    );
    await refused(root, ["package", "check"], /this is the change the verification failed/);

    // The implementer revises, the check runs again, and only a pass for the new diff commits
    const source = join(root, "packages/core/src/format.mjs");
    writeFileSync(source, readFileSync(source, "utf8").replace('/** 1536 -> "1.5 kB" */\n', ""));
    assert.doesNotMatch((await cli(root, "status")).out, /agent: refactor:refactoring-implementer/);
    await cli(root, "package", "check");
    await cli(root, "advance");
    await refused(root, ["package", "settle"], /WP1\.verification\.json: missing/);
    writeAs(
        root,
        "refactoring-verifier",
        record,
        verification(state(root).workPackages[0].diffHash)
    );
    assert.match(
        (await cli(root, "package", "settle")).out,
        /^settled: WP1 is committed as [0-9a-f]{40}/
    );
    assert.notEqual(git(root, "rev-parse", "HEAD"), head);
});

test("a work package edited after its check is not committed", async () => {
    const { root } = await fixture("verification");
    writeAs(
        root,
        "refactoring-verifier",
        `${AUDIT_REL}/verifications/WP1.verification.json`,
        verification(state(root).workPackages[0].diffHash)
    );
    writeFileSync(
        join(root, "packages/core/src/format.mjs"),
        "export const formatBytes = () => '';\n"
    );
    await refused(root, ["package", "settle"], /WP1 changed after it was checked/);
});

test("status names the next step: the command to run, or the agent with its model and brief", async () => {
    const discovery = (await cli((await fixture("discovery")).root, "status")).out;
    assert.match(
        discovery,
        /^audit: fixture-1, stage discovery, in docs\/refactoring\/audits\/fixture-1\/$/m
    );
    assert.match(
        discovery,
        /agent: refactor:quality-specialist \| model: sonnet \| effort: medium/
    );
    assert.match(
        discovery,
        /Methods, read each in full before you start: .*methods\/dead-code-analysis\.md, .*duplication-analysis\.md/
    );
    assert.match(discovery, /agent: refactor:domain-specialist/);
    const approval = (await cli((await fixture("approval")).root, "status")).out;
    assert.match(approval, /^approval: none$/m);
    assert.match(approval, /run: node ".*cli\.mjs" digest\n {2}note: present the plan/);
    const approved = (await cli((await fixture("approved")).root, "status")).out;
    assert.match(
        approved,
        /^approval: recorded for digest [0-9a-f]{16} \(initiatives I1, I5; work packages WP1, WP6\)$/m
    );
    assert.match(approved, /^gate: holds$/m);
    const reviewing = await fixture("review");
    assert.equal(
        (
            (await cli(reviewing.root, "status")).out.match(/agent: refactor:findings-reviewer/g) ??
            []
        ).length,
        2,
        "one reviewer per assignment with findings"
    );
    writeAs(
        reviewing.root,
        "domain-specialist",
        `${AUDIT_REL}/discoveries/A2-domain.findings.json`,
        { ...FINDINGS_A2, findings: [] },
        git(reviewing.root, "ls-files").split("\n")
    );
    const review = (await cli(reviewing.root, "status")).out;
    assert.match(review, /agent: refactor:findings-reviewer/);
    assert.doesNotMatch(
        review,
        /A2-domain\.review/,
        "an assignment without findings needs no review"
    );
    const verify = (await cli((await fixture("verification")).root, "status")).out;
    assert.match(
        verify,
        /agent: refactor:refactoring-verifier[\s\S]*diffHash "[0-9a-f]{64}"[\s\S]*run: node ".*" package settle/
    );
    assert.equal(existsSync(join((await fixture("repository")).root, "docs")), false);
});

test("a work package path is plain source: no audit files, no .claude, no .git, no globs, in any case", () => {
    const root = "docs/refactoring";
    for (const path of [
        "packages/core/src/format.mjs",
        "packages/core",
        "documentation",
        "docs-site/readme.md",
        ".github/workflows",
        // File-based routes: brackets are plain characters in a path
        "apps/mobile/app/post/[postId].tsx",
        "apps/web/app/[[...slug]]/page.tsx",
        "apps/mobile/app/(tabs)/[id]",
    ]) {
        assert.equal(pathProblem(path, root), null, path);
    }
    for (const path of [
        ".",
        "./",
        "docs",
        "docs/",
        "Docs/Refactoring/audits/a/plan.json",
        "docs/refactoring",
        ".claude",
        ".Claude/settings.json",
        "./.claude/hooks",
        ".git/hooks/pre-commit",
        "packages/core/.GIT/config",
        ":(exclude)packages/core",
        ":!packages",
        "packages/*/src",
        "packages/core/[id]/*.mjs",
        "docs/refactoring/[id].json",
        ".claude/[id].md",
        "app/[id]/.git/config",
        "packages/core/src/?.mjs",
    ]) {
        assert.notEqual(pathProblem(path, root), null, path);
    }
});

/** Approves a selection as the operator does: by the prompt hook. */
async function approveSelection(root, select) {
    const { out } = await cli(root, "digest", "--select", select);
    const digest = /^Digest: ([0-9a-f]{16})$/m.exec(out)[1];
    const result = hook("approval", { prompt: `/refactor:approve ${digest}` }, root);
    assert.match(result.output.hookSpecificOutput.additionalContext, /REFACTOR-APPROVAL-RECORDED/);
    return result.output;
}

/** Takes the active work package from its change to its commit. */
async function finishPackage(root, id, criteria) {
    assert.match((await cli(root, "package", "check")).out, new RegExp(`checked: ${id} `));
    assert.equal((await cli(root, "advance")).code, 0);
    const { diffHash } = state(root).workPackages.find((entry) => entry.id === id);
    writeAs(root, "refactoring-verifier", `${AUDIT_REL}/verifications/${id}.verification.json`, {
        ...verification(diffHash),
        workPackageId: id,
        criteria: criteria.map((criterion) => ({ criterion, met: true, evidence: "The diff." })),
    });
    const { code, out, err } = await cli(root, "package", "settle");
    assert.equal(code, 0, err);
    return out;
}

const CHUNK = `export function chunk(items, size) {
    const out = [];
    for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
    return out;
}
`;

test("work packages that add files are taken one after the other to the close, and the approval names what it opened", async () => {
    const { root } = await fixture("approval");
    const approved = await approveSelection(root, "I1,I2");
    assert.match(
        approved.systemMessage,
        /approved digest [0-9a-f]{16} of audit fixture-1\. The implementer may now change: WP1 \(packages\/core\/src\/format\.mjs\); WP2 \(packages\/core\/src\/chunk\.mjs, packages\/core\/src\/index\.mjs\); WP3 /
    );
    const record = JSON.parse(readFileSync(recordFile(root, AUDIT_ID, HOME), "utf8"));
    assert.match(record.fingerprint, /^[0-9a-f]{64}$/);
    assert.equal(record.fingerprint.slice(0, 16), record.digest);

    await cli(root, "advance");
    assert.match((await cli(root, "package", "start")).out, /WP1/);
    removeDeadExport(root);
    await finishPackage(root, "WP1", PLAN.workPackages[0].acceptanceCriteria);

    // WP2 creates a file the inventory has never seen
    await cli(root, "advance");
    assert.match((await cli(root, "package", "start")).out, /WP2/);
    const added = join(root, "packages/core/src/chunk.mjs");
    writeFileSync(added, CHUNK);
    const index = join(root, "packages/core/src/index.mjs");
    writeFileSync(index, `${readFileSync(index, "utf8")}export { chunk } from "./chunk.mjs";\n`);
    for (const path of PLAN.workPackages[1].paths) logImplementerEdit(root, path);
    await cli(root, "package", "check");
    const first = state(root).workPackages[1].diffHash;
    assert.match(
        readFileSync(join(root, AUDIT_REL, "evidence/packages/WP2.diff"), "utf8"),
        /untracked: packages\/core\/src\/chunk\.mjs \(sha256 [0-9a-f]{64}\)\n[^]*\+export function chunk/,
        "the verifier sees the content of a new file"
    );
    // A new file's content is part of what was checked
    writeFileSync(added, CHUNK.replace("i += size", "i += size + 0"));
    await refused(root, ["advance"], /work package WP2 changed after it was checked/);
    await cli(root, "package", "check");
    assert.notEqual(state(root).workPackages[1].diffHash, first);
    await finishPackage(root, "WP2", PLAN.workPackages[1].acceptanceCriteria);
    assert.match(
        git(root, "show", "--name-only", "--format=", "HEAD"),
        /packages\/core\/src\/chunk\.mjs/
    );

    // The audit goes on after the repository gained a file
    const { code, err } = await cli(root, "advance");
    assert.equal(code, 0, err);
    assert.match((await cli(root, "package", "start")).out, /WP3/);
    for (const rel of ["packages/web/src/list.mjs", "packages/cli/src/batch.mjs"]) {
        const file = join(root, rel);
        writeFileSync(file, `${readFileSync(file, "utf8")}// uses core's chunk\n`);
        logImplementerEdit(root, rel);
    }
    await finishPackage(root, "WP3", PLAN.workPackages[2].acceptanceCriteria);
    assert.equal((await cli(root, "advance")).code, 0);
    assert.equal(state(root).stage, "close");
    await cli(root, "report");
    assert.equal((await cli(root, "advance")).code, 0);
    assert.equal(state(root).stage, "closed");
    assert.equal(existsSync(recordFile(root, AUDIT_ID, HOME)), false);
    assert.equal(
        existsSync(recordFile(root, AUDIT_ID, HOME).replace(/\.json$/, ".closed.json")),
        true
    );
});

test("a commit that was made before the run died is recognised, not made twice", async () => {
    const { root } = await fixture("verification");
    const { diffHash } = state(root).workPackages[0];
    writeAs(
        root,
        "refactoring-verifier",
        `${AUDIT_REL}/verifications/WP1.verification.json`,
        verification(diffHash)
    );
    const before = readFileSync(join(root, AUDIT_REL, "state.json"), "utf8");
    assert.equal((await cli(root, "package", "settle")).code, 0);
    const commit = git(root, "rev-parse", "HEAD");
    // The run died after the commit and before the state was saved
    writeFileSync(join(root, AUDIT_REL, "state.json"), before);
    const { code, out } = await cli(root, "package", "settle");
    assert.equal(code, 0);
    assert.match(out, new RegExp(commit.slice(0, 7)));
    assert.equal(git(root, "rev-parse", "HEAD"), commit);
    assert.deepEqual(
        [state(root).workPackages[0].status, state(root).workPackages[0].commit],
        ["verified", commit]
    );
});

test("a package command is refused when the project config changed since the audit started", async () => {
    const { root } = await fixture("implementation");
    removeDeadExport(root);
    editJson(root, ".claude/refactor.config.json", (config) => {
        config.checks.impacted = [{ command: "node -e 0" }];
    });
    await refused(root, ["package", "check"], /the project config changed since the audit started/);
});

test("every review needs its own reviewer", async () => {
    const { root } = await fixture("review");
    const finding = { ...FINDINGS_A1.findings[0], id: "A2-domain-F1", method: "monorepo-analysis" };
    writeAs(root, "domain-specialist", `${AUDIT_REL}/discoveries/A2-domain.findings.json`, {
        ...FINDINGS_A2,
        findings: [finding],
    });
    const reviews = {
        "A1-quality": REVIEW_A1,
        "A2-domain": {
            ...REVIEW_A1,
            assignmentId: "A2-domain",
            decisions: [{ ...REVIEW_A1.decisions[0], findingId: "A2-domain-F1" }],
        },
    };
    for (const [id, review] of Object.entries(reviews)) {
        const rel = `${AUDIT_REL}/reviews/${id}.review.json`;
        mkdirSync(join(root, AUDIT_REL, "reviews"), { recursive: true });
        writeFileSync(join(root, rel), JSON.stringify(review));
        appendLog(join(root, AUDIT_REL), {
            agent: "one-reviewer",
            role: "findings-reviewer",
            event: "write",
            path: rel,
        });
    }
    await refused(
        root,
        ["advance"],
        /A2-domain\.review\.json: written by the agent that also wrote .*A1-quality\.review\.json; every review needs its own reviewer/
    );
    writeAs(
        root,
        "findings-reviewer",
        `${AUDIT_REL}/reviews/A2-domain.review.json`,
        reviews["A2-domain"]
    );
    assert.equal((await cli(root, "advance")).code, 0);
});

test("an audit whose findings are all rejected closes without a plan and without an approval", async () => {
    const { root } = await fixture("consolidation");
    writeAs(root, "findings-reviewer", `${AUDIT_REL}/reviews/A1-quality.review.json`, {
        ...REVIEW_A1,
        decisions: REVIEW_A1.decisions.map((decision) => ({
            ...REVIEW_A1.decisions[2],
            findingId: decision.findingId,
        })),
    });
    writeAs(root, "findings-reviewer", `${AUDIT_REL}/reviews/A2-domain.review.json`, {
        ...REVIEW_A2,
        decisions: [{ ...REVIEW_A1.decisions[2], findingId: "A2-domain-F1" }],
    });
    const head = git(root, "rev-parse", "HEAD");
    for (const stage of ["approval", "close"]) {
        const { code, err } = await cli(root, "advance");
        assert.equal(code, 0, err);
        assert.equal(state(root).stage, stage);
    }
    assert.doesNotMatch((await cli(root, "status")).out, /refactor:refactoring-/);
    await cli(root, "report");
    assert.equal((await cli(root, "advance")).code, 0);
    assert.equal(state(root).stage, "closed");
    // No work package was committed: the close is the audit's one commit
    assert.equal(git(root, "rev-parse", "HEAD~1"), head);
    assert.equal(git(root, "log", "-1", "--format=%s"), "refactor: close audit fixture-1");
    assert.equal(existsSync(join(root, AUDIT_REL, "plan.json")), false);
});
