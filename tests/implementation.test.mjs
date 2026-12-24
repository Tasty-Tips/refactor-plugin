/**
 * The end of an audit, on the fixture audit: an implementer's file request is the only way a
 * work package deletes or moves a file and stays inside the approved paths; a work package
 * the operator dropped or a verifier the operator overruled is decided by a typed command and
 * by nothing else (D7); a check may reformat what the package changed and nothing more; a
 * damaged read log stops the audit; and nothing is ever pushed.
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
    appendFileSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    renameSync,
    rmSync,
    symlinkSync,
    unlinkSync,
    writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";

import {
    PLAN,
    logImplementerEdit,
    removeDeadExport,
    requestDeadFileDeletion,
    verification,
    writeAs,
} from "../evals/lib/scaffold.mjs";
import { recordFile } from "../scripts/lib/approval.mjs";
import { decisionsFile, droppedPackages } from "../scripts/lib/decisions.mjs";
import { ignoresCase } from "../scripts/lib/paths.mjs";
import { loadContext } from "../scripts/lib/project.mjs";
import { appendLog, readLog } from "../scripts/lib/readlog.mjs";
import { applyRequest, loadRequest } from "../scripts/lib/requests.mjs";
import {
    AUDIT_ID,
    AUDIT_REL,
    HOME,
    PLUGIN_ROOT,
    cleanup,
    cli,
    editState,
    fixture,
    hook,
    verdict,
    write,
} from "./helpers/fixture.mjs";

after(cleanup);

const git = (root, ...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const state = (root) => JSON.parse(readFileSync(join(root, AUDIT_REL, "state.json"), "utf8"));
const entryOf = (root, id) => state(root).workPackages.find((entry) => entry.id === id);
const text = (root, rel) => readFileSync(join(root, rel), "utf8");
const guard = (root, agent, rel) =>
    verdict(hook("write-guard", write(agent, join(root, rel)), root));
const prompt = (root, typed, extra = {}) =>
    hook(
        "approval",
        { hook_event_name: "UserPromptSubmit", prompt: typed, session_id: "s1", ...extra },
        root
    );
const refused = async (root, command, message) => {
    const { code, err } = await cli(root, ...command);
    assert.equal(code, 1, `${command.join(" ")} should be refused`);
    assert.match(err, message);
};
const ok = async (root, ...command) => {
    const result = await cli(root, ...command);
    assert.equal(result.code, 0, `${command.join(" ")}: ${result.err}`);
    return result.out;
};

const DEAD_FILE = "packages/web/src/legacy-table.mjs";
const FORMAT = "packages/core/src/format.mjs";
const REQUEST = `${AUDIT_REL}/requests/WP6.files.json`;
const APPLYING = `${AUDIT_REL}/requests/WP6.files.applying.json`;
const VERIFICATION = `${AUDIT_REL}/verifications/WP1.verification.json`;

/** The fixture with WP1 committed and WP6 picked up: the work package that deletes a file. */
async function secondPackage() {
    const { root } = await fixture("second-package");
    assert.match(await ok(root, "package", "start"), /^active work package: WP6$/);
    return root;
}

/** The fixture with WP1 implemented, checked and failed by its verifier. */
async function failedVerification() {
    const { root } = await fixture("verification");
    writeAs(
        root,
        "refactoring-verifier",
        VERIFICATION,
        verification(entryOf(root, "WP1").diffHash, "fail")
    );
    assert.match(await ok(root, "package", "settle"), /^settled: verification of WP1 is fail/);
    return root;
}

test("an approved plan resumes after its first work package: the next one is picked up and no other", async () => {
    const { root } = await fixture("second-package");
    assert.deepEqual(
        [state(root).stage, state(root).activeWorkPackage, entryOf(root, "WP1").status],
        ["implementation", null, "verified"]
    );
    const status = await ok(root, "status");
    assert.match(status, /run: node ".*" package start$/m);
    assert.doesNotMatch(status, /agent:/, "nothing is implemented before a package is picked up");
    assert.match(await ok(root, "package", "start"), /WP6$/);
    // Asked again, as a resumed session does, nothing is started twice
    assert.match(await ok(root, "package", "start"), /WP6$/);
    assert.deepEqual(
        state(root).workPackages.map(({ id, status: s }) => [id, s]),
        [
            ["WP1", "verified"],
            ["WP6", "active"],
        ]
    );
    const brief = await ok(root, "status");
    assert.match(brief, /agent: refactor:refactoring-implementer/);
    assert.match(brief, /You may change only: packages\/web\/src\/legacy-table\.mjs\./);
    assert.match(
        brief,
        /You cannot delete or move a file yourself\. To have files deleted or moved, write .*requests\/WP6\.files\.json in the format of .*file-request\.schema\.json/
    );
});

test("an implementer writes its own file request and no other file of the audit", async () => {
    const root = await secondPackage();
    assert.match(guard(root, "refactoring-implementer", REQUEST).reason, /^REFACTOR-ARTIFACT/);
    assert.notEqual(guard(root, "refactoring-implementer", DEAD_FILE).decision, "deny");
    for (const rel of [
        `${AUDIT_REL}/requests/WP1.files.json`,
        `${AUDIT_REL}/requests/WP6.files.applied-1.json`,
        `${AUDIT_REL}/requests/other.json`,
        `${AUDIT_REL}/plan.json`,
        FORMAT,
    ])
        assert.equal(guard(root, "refactoring-implementer", rel).decision, "deny", rel);
    for (const agent of ["refactoring-verifier", "quality-specialist", null])
        assert.equal(guard(root, agent, REQUEST).decision, "deny", String(agent));
});

test("a file request that reaches outside the work package changes nothing and is sent back", async () => {
    const root = await secondPackage();
    const cases = [
        [
            [{ op: "delete", path: "packages/web/src/list.mjs" }],
            /is outside the work package's paths/,
        ],
        [[{ op: "delete", path: "README.md" }], /README\.md is outside the work package's paths/],
        [
            [{ op: "move", path: DEAD_FILE, to: "packages/web/src/table.mjs" }],
            /packages\/web\/src\/table\.mjs is outside the work package's paths/,
        ],
        [[{ op: "delete", path: DEAD_FILE, to: DEAD_FILE }], /a delete has no `to`/],
        [[{ op: "move", path: DEAD_FILE }], /a move names where the file goes/],
        [
            [
                { op: "delete", path: DEAD_FILE },
                { op: "delete", path: DEAD_FILE },
            ],
            /operation 2 \(delete .*\): .* does not exist/,
        ],
    ];
    for (const [operations, message] of cases) {
        requestDeadFileDeletion(root, operations);
        await refused(root, ["package", "check"], message);
        assert.equal(existsSync(join(root, DEAD_FILE)), true, "nothing is deleted");
        assert.equal(git(root, "status", "--porcelain", "--", "packages"), "");
        assert.equal(existsSync(join(root, REQUEST)), true, "the request is not set aside");
    }
    // The implementer is sent back to exactly what is wrong with it
    const status = await ok(root, "status");
    assert.match(status, /agent: refactor:refactoring-implementer/);
    assert.match(status, /Your file request is not accepted and nothing was deleted or moved/);

    // What the schema refuses never reaches a path check
    for (const path of ["../outside.txt", "/etc/hosts", "~/x", "packages/../README.md"]) {
        requestDeadFileDeletion(root, [{ op: "delete", path }]);
        await refused(root, ["package", "check"], /WP6\.files\.json/);
    }
    requestDeadFileDeletion(root, [{ op: "delete", path: `${AUDIT_REL}/plan.json` }]);
    await refused(root, ["package", "check"], /plan\.json/);
    assert.equal(existsSync(join(root, AUDIT_REL, "plan.json")), true);

    // A request nobody's hook saw an implementer write is nobody's request
    rmSync(join(root, REQUEST));
    mkdirSync(join(root, AUDIT_REL, "requests"), { recursive: true });
    const { auditId } = JSON.parse(text(root, `${AUDIT_REL}/plan.json`));
    const forged = (workPackageId) =>
        writeFileSync(
            join(root, REQUEST),
            JSON.stringify({
                schemaVersion: 1,
                auditId,
                workPackageId,
                operations: [{ op: "delete", path: DEAD_FILE }],
            })
        );
    forged("WP6");
    // The earlier, refused requests were the implementer's: this one is judged by its last writer
    writeAs(root, "refactoring-verifier", REQUEST, JSON.parse(text(root, REQUEST)));
    await refused(
        root,
        ["package", "check"],
        /must be written by the work package's implementer \(the read log shows: refactoring-verifier\)/
    );
    writeAs(root, "refactoring-implementer", REQUEST, {
        ...JSON.parse(text(root, REQUEST)),
        workPackageId: "WP1",
    });
    await refused(root, ["package", "check"], /workPackageId is not WP6/);
    assert.equal(existsSync(join(root, DEAD_FILE)), true);
});

test("the CLI deletes the requested file once, records it as the implementer's change, and the diff shows it", async () => {
    const root = await secondPackage();
    requestDeadFileDeletion(root);
    const out = await ok(root, "package", "check");
    assert.match(out, /^file request: deleted packages\/web\/src\/legacy-table\.mjs$/m);
    assert.match(out, /^checked: WP6 stays inside its paths and no check regressed/m);
    assert.equal(existsSync(join(root, DEAD_FILE)), false);
    assert.equal(existsSync(join(root, REQUEST)), false);
    assert.equal(existsSync(join(root, AUDIT_REL, "requests/WP6.files.applied-1.json")), true);
    assert.deepEqual(
        readLog(join(root, AUDIT_REL))
            .filter(({ path, event }) => path === DEAD_FILE && event === "write")
            .map(({ role, event, via }) => [role, event, via]),
        [["refactoring-implementer", "write", "file-request"]]
    );
    assert.match(
        text(root, `${AUDIT_REL}/evidence/packages/WP6.diff`),
        /^deleted file mode [\s\S]*^-export function renderLegacyTable/m
    );
    assert.equal(entryOf(root, "WP6").fileRequests, 1);
    // Checked again without a new request, nothing more happens
    assert.doesNotMatch(await ok(root, "package", "check"), /file request/);
    // The verifier is told what a deletion looks like
    await ok(root, "advance");
    assert.match(
        await ok(root, "status"),
        /The work package may change only: packages\/web\/src\/legacy-table\.mjs\. A file it deleted or moved is in the diff as a deletion/
    );
});

test("a file removed behind the audit's back is not the work package's change", async () => {
    const root = await secondPackage();
    rmSync(join(root, DEAD_FILE));
    await refused(
        root,
        ["package", "check"],
        /WP6: changed without a recorded edit by the implementer: packages\/web\/src\/legacy-table\.mjs/
    );
});

test("a request a run that died had half carried out is finished, not repeated", async () => {
    const root = await secondPackage();
    requestDeadFileDeletion(root);
    // The run took the request up (its second name), removed the file and died before it
    // logged the deletion or set the request aside
    renameSync(join(root, REQUEST), join(root, APPLYING));
    rmSync(join(root, DEAD_FILE));
    assert.match(await ok(root, "package", "check"), /^file request: deleted/m);
    assert.equal(existsSync(join(root, REQUEST)), false);
    assert.equal(
        readLog(join(root, AUDIT_REL)).filter(({ via }) => via === "file-request").length,
        1
    );
});

test("a move stays inside the paths, never overwrites, and logs both ends", async () => {
    const root = await secondPackage();
    const context = await loadContext(root);
    const wide = { id: "WP6", paths: ["packages/web/src"] };
    const request = (operations) =>
        requestDeadFileDeletion(root, operations) ??
        loadRequest(context, wide, readLog(context.audit.dir));
    const to = "packages/web/src/old/table.mjs";
    assert.match(
        (await request([{ op: "move", path: DEAD_FILE, to: "packages/web/src/list.mjs" }]))
            .problems[0],
        /packages\/web\/src\/list\.mjs exists already: a move never overwrites/
    );
    assert.match(
        (await request([{ op: "delete", path: "packages/web/src" }])).problems[0],
        /is a directory: name its files/
    );
    assert.match(
        (await request([{ op: "move", path: DEAD_FILE, to: "packages/web/test/table.mjs" }]))
            .problems[0],
        /packages\/web\/test\/table\.mjs is outside the work package's paths/
    );
    // A sequence is judged in order: what the first operation made, the second may remove
    const chained = await request([
        { op: "move", path: DEAD_FILE, to },
        { op: "delete", path: to },
    ]);
    assert.deepEqual(chained.problems, []);
    await request([{ op: "move", path: DEAD_FILE, to }]);
    const entry = {};
    assert.deepEqual(await applyRequest(context, wide, entry, readLog(context.audit.dir)), [
        `moved ${DEAD_FILE} to ${to}`,
    ]);
    assert.equal(existsSync(join(root, DEAD_FILE)), false);
    assert.match(text(root, to), /renderLegacyTable/);
    assert.deepEqual(
        readLog(context.audit.dir)
            .filter(({ via }) => via === "file-request")
            .map(({ path }) => path)
            .sort(),
        [DEAD_FILE, to].sort()
    );
    assert.equal(entry.fileRequests, 1);
});

test("only the operator drops a work package, by a typed command, and never a committed one", async () => {
    const { root } = await fixture("implementation");
    removeDeadExport(root);
    const record = decisionsFile(root, AUDIT_ID, HOME);
    const nothing = (result, message) => {
        assert.equal(result.output.decision, "block");
        assert.match(result.output.reason, /^refactor plugin: nothing was decided\. /);
        assert.match(result.output.reason, message);
        assert.equal(existsSync(record), false);
    };
    nothing(prompt(root, "/refactor:drop WP1"), /then your reason, on one line/);
    nothing(prompt(root, "/refactor:drop WP1 no\nlonger wanted"), /on one line/);
    nothing(prompt(root, "/refactor:drop WP9 not wanted"), /WP9 is not an approved work package/);
    nothing(prompt(root, "/refactor:drop WP2 not wanted"), /WP2 is not an approved work package/);
    nothing(
        prompt(root, "/refactor:drop WP1 not wanted", { agent_id: "a1", agent_type: "x" }),
        /Only the operator decides/
    );
    nothing(
        prompt(root, "/refactor:overrule WP1 I disagree"),
        /not a work package whose change a verifier has just failed/
    );
    // Said in a sentence, it is a sentence
    assert.equal(prompt(root, "please run /refactor:drop WP1 for me").output, null);

    const done = prompt(
        root,
        "/refactor:drop WP1 The helper is used by a script outside the repo  "
    );
    assert.equal(
        done.output.systemMessage,
        "refactor: work package WP1 of audit fixture-1 is given up. Nothing that was committed is undone."
    );
    assert.match(done.output.hookSpecificOutput.additionalContext, /^REFACTOR-DECISION-RECORDED: /);
    const written = JSON.parse(readFileSync(record, "utf8"));
    assert.deepEqual(
        written.decisions.map(({ kind, workPackageId, reason, sessionId }) => [
            kind,
            workPackageId,
            reason,
            sessionId,
        ]),
        [["drop", "WP1", "The helper is used by a script outside the repo", "s1"]]
    );
    assert.equal(record.startsWith(root), false, "the record is outside the repository");
    assert.match(prompt(root, "/refactor:drop WP1 again").output.reason, /WP1 is dropped already/);

    // Until it is set aside nothing else goes on
    const status = await ok(root, "status");
    assert.match(status, /the operator dropped WP1: not set aside yet/);
    assert.match(status, /run: node ".*" package drop$/m);
    assert.doesNotMatch(status, /agent:/);
    await refused(root, ["package", "check"], /the operator dropped WP1: set that aside first/);
    assert.notEqual(guard(root, "refactoring-implementer", FORMAT).decision, "deny");

    const head = git(root, "rev-parse", "HEAD");
    const out = await ok(root, "package", "drop");
    assert.match(
        out,
        /^dropped: WP1 \(The helper is used by a script outside the repo\); its change is kept in .*WP1\.dropped\.diff and undone in packages\/core\/src\/format\.mjs$/
    );
    assert.equal(git(root, "status", "--porcelain", "--", "packages"), "", "the change is undone");
    assert.match(text(root, FORMAT), /export function formatLegacyDate/);
    assert.match(
        text(root, `${AUDIT_REL}/evidence/packages/WP1.dropped.diff`),
        /^-export function formatLegacyDate/m
    );
    assert.equal(git(root, "rev-parse", "HEAD"), head, "nothing is committed or reset");
    assert.deepEqual(
        [
            entryOf(root, "WP1").status,
            entryOf(root, "WP1").dropped.reason,
            state(root).activeWorkPackage,
        ],
        ["dropped", "The helper is used by a script outside the repo", null]
    );
    assert.match(await ok(root, "package", "drop"), /^dropped: nothing/);
    // A dropped work package takes no more edits, and the audit goes on with the next one
    assert.equal(guard(root, "refactoring-implementer", FORMAT).decision, "deny");
    assert.match(await ok(root, "package", "start"), /WP6$/);

    const committed = await fixture("second-package");
    assert.match(
        prompt(committed.root, "/refactor:drop WP1 changed my mind").output.reason,
        /WP1 is verified and committed \([0-9a-f]{40}\): a commit is undone with git, by you/
    );
    const early = await fixture("approval");
    assert.match(
        prompt(early.root, "/refactor:drop WP1 too early").output.reason,
        /the audit is at stage approval/
    );
});

test("a dropped work package takes those that depend on it, and no other", () => {
    const { workPackages } = PLAN;
    const drop = (workPackageId) => [{ kind: "drop", workPackageId, reason: "no" }];
    assert.deepEqual(
        [...droppedPackages(workPackages, drop("WP2"))],
        [
            ["WP2", "no"],
            ["WP3", "depends on WP2, which the operator dropped"],
        ]
    );
    assert.deepEqual([...droppedPackages(workPackages, drop("WP3")).keys()], ["WP3"]);
    assert.deepEqual([...droppedPackages(workPackages, drop("WP9")).keys()], []);
    assert.deepEqual(
        [...droppedPackages(workPackages, [{ kind: "overrule", workPackageId: "WP2" }]).keys()],
        []
    );
});

test("with everything left dropped the audit closes, and the report and the backlog say what was given up", async () => {
    const { root } = await fixture("second-package");
    assert.equal(prompt(root, "/refactor:drop WP6 Keep | it for the old screen").status, 0);
    assert.match(
        await ok(root, "package", "drop"),
        /^dropped: WP6 \(Keep \| it for the old screen\)$/
    );
    assert.match(await ok(root, "status"), /^gate: holds$/m);
    assert.match(await ok(root, "advance"), /^advanced: implementation → close$/);
    await ok(root, "report");
    const report = text(root, `${AUDIT_REL}/report.md`);
    assert.match(
        report,
        /\| WP6 \| I5 \| A1-quality-F6 \| dropped \| {2}\| 0 \| dropped: Keep \\\| it for the old screen \|/
    );
    assert.match(report, /- Work packages the operator dropped: WP6; verifiers overruled: none\./);
    await ok(root, "advance");
    assert.equal(state(root).stage, "closed");
    const backlog = JSON.parse(text(root, "docs/refactoring/backlog.json"));
    const stateOf = (title) => backlog.items.find((item) => title.test(item.title)).status;
    assert.equal(stateOf(/legacy-table/), "validated", "the finding stands for a later audit");
    assert.equal(stateOf(/formatLegacyDate/), "verified");
    assert.equal(existsSync(join(root, DEAD_FILE)), true);
    // The decisions are retired with the approval
    const record = decisionsFile(root, AUDIT_ID, HOME);
    assert.equal(existsSync(record), false);
    assert.equal(existsSync(record.replace(/\.json$/, ".closed.json")), true);
});

test("a work package dropped while it waits for its verifier is undone and the audit is back at implementation", async () => {
    const { root } = await fixture("verification");
    prompt(root, "/refactor:drop WP1 not this time");
    assert.match(await ok(root, "status"), /run: node ".*" package drop$/m);
    await refused(root, ["package", "settle"], /dropped WP1/);
    await ok(root, "package", "drop");
    assert.deepEqual(
        [state(root).stage, entryOf(root, "WP1").status],
        ["implementation", "dropped"]
    );
    assert.match(text(root, FORMAT), /formatLegacyDate/);
});

test("the operator overrules a verifier for exactly the change it failed, and the checks still decide", async () => {
    const root = await failedVerification();
    const failedHash = entryOf(root, "WP1").failedDiffHash;
    const status = await ok(root, "status");
    assert.match(
        status,
        /note: work package WP1 failed its verification \(1 so far\)\. Only the operator can end this another way, by typing \/refactor:overrule WP1 <reason> .* or \/refactor:drop WP1 <reason>/
    );
    await refused(root, ["package", "check"], /this is the change the verification failed/);

    const done = prompt(
        root,
        "/refactor:overrule WP1 The criterion is met, the verifier misread the diff"
    );
    assert.equal(
        done.output.systemMessage,
        `refactor: the verifier's fail of work package WP1 of audit fixture-1 is overruled for the change as it stands (${failedHash.slice(0, 16)}). It is committed once the repository's checks pass on it.`
    );
    const [decision] = JSON.parse(
        readFileSync(decisionsFile(root, AUDIT_ID, HOME), "utf8")
    ).decisions;
    assert.deepEqual(
        [decision.kind, decision.workPackageId, decision.diffHash],
        ["overrule", "WP1", failedHash]
    );

    const next = await ok(root, "status");
    assert.doesNotMatch(next, /agent:/, "the implementer is not sent back");
    assert.match(next, /run: node ".*" package check$/m);
    await ok(root, "package", "check");
    await ok(root, "advance");
    const verifying = await ok(root, "status");
    assert.doesNotMatch(verifying, /agent: refactor:refactoring-verifier/);
    assert.match(verifying, /run: node ".*" package settle$/m);
    assert.match(
        await ok(root, "package", "settle"),
        /^settled: WP1 is committed as [0-9a-f]{40} \(the verifier's fail was overruled by the operator: The criterion is met, the verifier misread the diff\)$/
    );
    const entry = entryOf(root, "WP1");
    assert.deepEqual(
        [entry.status, entry.overruled.reason, entry.verificationFailures, entry.failedDiffHash],
        ["verified", "The criterion is met, the verifier misread the diff", 1, undefined]
    );
    assert.match(git(root, "log", "-1", "--format=%s"), /\(fixture-1 WP1\)$/);
    // The failed verification stays on record beside the commit
    assert.equal(
        existsSync(join(root, AUDIT_REL, "verifications/WP1.failed-1.verification.json")),
        true
    );
});

test("the implementer is sent to the failed verification under the name it has, also when the run that settled it died before setting it aside", async () => {
    const root = await failedVerification();
    const aside = `${AUDIT_REL}/verifications/WP1.failed-1.verification.json`;
    assert.match(await ok(root, "status"), new RegExp(`read ${aside} and fix exactly`));
    // The state was saved and the run died before the rename
    renameSync(join(root, aside), join(root, VERIFICATION));
    const status = await ok(root, "status");
    assert.match(status, new RegExp(`read ${VERIFICATION} and fix exactly`));
    assert.doesNotMatch(status, /failed-1/);
});

test("an overrule does not outlive the change it was typed for, and does not pass a failing check", async () => {
    const revised = await failedVerification();
    prompt(revised, "/refactor:overrule WP1 good enough as it is");
    // The implementer revises after all: the new change is a new change
    const source = join(revised, FORMAT);
    writeFileSync(source, readFileSync(source, "utf8").replace('/** 1536 -> "1.5 kB" */\n', ""));
    await ok(revised, "package", "check");
    await ok(revised, "advance");
    assert.match(await ok(revised, "status"), /agent: refactor:refactoring-verifier/);
    await refused(revised, ["package", "settle"], /WP1\.verification\.json: missing/);

    const late = await failedVerification();
    writeFileSync(
        join(late, FORMAT),
        readFileSync(join(late, FORMAT), "utf8").replace("1536", "1537")
    );
    assert.match(
        prompt(late, "/refactor:overrule WP1 good enough").output.reason,
        /WP1 was changed after its verifier failed it: the revised change is verified again/
    );

    // A change the checks fail is not committed by an overrule: there is no such command for it
    const { root } = await fixture("implementation", "breaking-implementation");
    await refused(root, ["package", "check"], /check failed \(exit 1\)/);
    assert.match(
        prompt(root, "/refactor:overrule WP1 the test is wrong").output.reason,
        /not a work package whose change a verifier has just failed/
    );
    const note = (await ok(root, "status")).match(/note: .*/)[0];
    assert.match(note, /failed the repository's checks/);
    assert.doesNotMatch(note, /overrule/);
    assert.match(note, /\/refactor:drop WP1 <reason>/);
});

test("the state refuses a drop or an overrule it cannot have recorded itself", async () => {
    const { root } = await fixture("second-package");
    const broken = async (change, message) => {
        const copy = (await fixture("second-package")).root;
        editState(copy, change);
        await refused(copy, ["advance"], message);
    };
    await broken(
        (s) => (s.workPackages[0].status = "dropped"),
        /work package WP1: dropped and the reason for it go together/
    );
    await broken((s) => {
        s.workPackages[0].status = "dropped";
        s.workPackages[0].dropped = { reason: "x", at: "2026-01-01T00:00:00.000Z" };
    }, /work package WP1 is dropped and has a commit/);
    await broken((s) => {
        s.workPackages.push({
            id: "WP6",
            status: "active",
            overruled: { reason: "x", at: "2026-01-01T00:00:00.000Z" },
        });
        s.activeWorkPackage = "WP6";
    }, /work package WP6 is overruled without being committed/);
    // A drop in the state the operator never typed is not a drop
    editState(root, (s) => {
        s.workPackages.push({
            id: "WP6",
            status: "dropped",
            dropped: { reason: "x", at: "2026-01-01T00:00:00.000Z" },
        });
    });
    await refused(
        root,
        ["advance"],
        /work package WP6 is marked as dropped, and the operator's decisions hold no drop of it/
    );
    assert.equal(state(root).stage, "implementation");
});

const FORMATTER = (file, target) =>
    `node -e "const fs=require('node:fs');if(!fs.readFileSync('${file}','utf8').includes('formatLegacyDate'))fs.appendFileSync('${target}','// formatted\\n')"`;

test("a check may reformat what the work package changed: the diff of record is the one after the checks", async () => {
    const { root } = await fixture("implementation", undefined, {
        name: "formatter",
        configure: (config) => config.checks.impacted.push({ command: FORMATTER(FORMAT, FORMAT) }),
    });
    removeDeadExport(root);
    const before = text(root, FORMAT);
    const out = await ok(root, "package", "check");
    assert.equal(text(root, FORMAT), `${before}// formatted\n`);
    const diff = text(root, `${AUDIT_REL}/evidence/packages/WP1.diff`);
    assert.match(
        diff,
        /^\+\/\/ formatted$/m,
        "the verifier judges the file as it will be committed"
    );
    assert.match(out, new RegExp(`diffHash ${entryOf(root, "WP1").diffHash}`));
    // The verification of that diff commits exactly it
    await ok(root, "advance");
    writeAs(
        root,
        "refactoring-verifier",
        VERIFICATION,
        verification(entryOf(root, "WP1").diffHash)
    );
    assert.match(await ok(root, "package", "settle"), /^settled: WP1 is committed/);
    assert.match(git(root, "show", "HEAD", "--", FORMAT), /^\+\/\/ formatted$/m);
});

test("the settings for the audits' own files are committed with the work package", async () => {
    const { root } = await fixture("implementation");
    const settings = "docs/refactoring/.prettierrc";
    writeFileSync(join(root, settings), "{}\n");
    removeDeadExport(root);
    await ok(root, "package", "check");
    await ok(root, "advance");
    writeAs(
        root,
        "refactoring-verifier",
        VERIFICATION,
        verification(entryOf(root, "WP1").diffHash)
    );
    await ok(root, "package", "settle");
    assert.equal(git(root, "show", `HEAD:${settings}`), "{}");
});

test("a check that changes a file the work package did not is refused", async () => {
    const { root } = await fixture("implementation", undefined, {
        name: "stray-formatter",
        configure: (config) =>
            config.checks.impacted.push({
                command: FORMATTER(FORMAT, "packages/web/src/list.mjs"),
            }),
    });
    removeDeadExport(root);
    await refused(
        root,
        ["package", "check"],
        /the checks changed files the work package had not changed \(packages\/web\/src\/list\.mjs\): a check may reformat what the work package changed and nothing else/
    );
    assert.equal(entryOf(root, "WP1").status, "active");
    assert.equal(entryOf(root, "WP1").diffHash, undefined);
});

test("a damaged read log stops the audit; a line torn off at the end does not", async () => {
    const { root } = await fixture("implementation");
    const dir = join(root, AUDIT_REL, "read-log");
    const file = join(
        dir,
        readdirSync(dir).find((name) => name.endsWith(".jsonl"))
    );
    const original = readFileSync(file, "utf8");
    const lines = original.trimEnd().split("\n");
    const damaged = /the read log is damaged \(read-log\/.*\.jsonl, line 2 is not a log entry\)/;

    // A run that was killed while it wrote: the last line is cut off, nothing follows it
    writeFileSync(file, `${original}{"agent":"a","role":"quality-spec`);
    assert.doesNotMatch(await ok(root, "status"), /damaged/);

    for (const [what, second] of [
        ["cut", lines[1].slice(0, 20)],
        ["not an entry", JSON.stringify({ agent: "a" })],
        [
            "an event the hooks never write",
            JSON.stringify({ ...JSON.parse(lines[1]), event: "delete" }),
        ],
        [
            "a field the hooks never write",
            JSON.stringify({ ...JSON.parse(lines[1]), forged: true }),
        ],
    ]) {
        writeFileSync(file, `${[lines[0], second, ...lines.slice(2)].join("\n")}\n`);
        assert.match(await ok(root, "status"), damaged, what);
        await refused(root, ["package", "check"], damaged);
        await refused(root, ["advance"], damaged);
    }
    writeFileSync(file, original);
    assert.doesNotMatch(await ok(root, "status"), /damaged/);
    // What the hooks and the CLI write passes: the file request's own lines too
    logImplementerEdit(root, FORMAT);
    appendFileSync(file, "");
    assert.doesNotMatch(await ok(root, "status"), /damaged/);
});

test("a refused digest withdraws the selection and the document that showed it", async () => {
    const { root } = await fixture("approval");
    const planMd = join(root, AUDIT_REL, "plan.md");
    assert.equal(existsSync(planMd), true);
    assert.ok(state(root).selection.digest);
    const plan = join(root, AUDIT_REL, "plan.json");
    const kept = readFileSync(plan, "utf8");

    writeFileSync(plan, "{ not json");
    assert.equal((await cli(root, "digest")).code, 1);
    assert.equal(state(root).selection, undefined, "an unreadable plan puts nothing forward");
    assert.equal(existsSync(planMd), false);
    assert.match(
        prompt(root, `/refactor:approve ${JSON.parse(kept).auditId ? "0".repeat(16) : ""}`).output
            .reason,
        /nothing was approved/
    );

    writeFileSync(plan, kept);
    await ok(root, "digest");
    assert.equal(existsSync(planMd), true);
    writeAs(root, "refactoring-architect", `${AUDIT_REL}/plan.json`, {
        ...JSON.parse(kept),
        initiatives: [],
        workPackages: [],
    });
    assert.equal((await cli(root, "digest")).code, 1);
    assert.equal(state(root).selection, undefined);
    assert.equal(existsSync(planMd), false);

    writeAs(root, "refactoring-architect", `${AUDIT_REL}/plan.json`, JSON.parse(kept));
    await ok(root, "digest");
    await refused(root, ["digest", "--select", "I9"], /I9/);
    assert.equal(state(root).selection, undefined);
    assert.equal(existsSync(planMd), false);
});

test("the audit commits on its own branch and nothing reaches a remote", async () => {
    const { root } = await fixture("close");
    const remote = mkdtempSync(join(HOME, "..", "remote-"));
    git(remote, "init", "-q", "--bare", "-b", "main");
    git(root, "remote", "add", "origin", remote);
    git(root, "push", "-q", "origin", "main");
    const refs = () => git(remote, "for-each-ref", "--format=%(refname) %(objectname)");
    const before = refs();
    await ok(root, "report");
    await ok(root, "advance");
    assert.equal(state(root).stage, "closed");
    assert.equal(refs(), before, "the remote is as it was");
    assert.equal(git(root, "branch", "--show-current"), "refactor/fixture-1");
    assert.equal(
        git(root, "rev-list", "--count", "main..HEAD"),
        "3",
        "two work packages and the close"
    );
    assert.equal(git(root, "for-each-ref", "refs/remotes/origin/refactor"), "");
    // Only the approved paths and the audit's own folder changed on the branch
    assert.deepEqual(
        git(root, "diff", "--name-status", "main", "HEAD")
            .split("\n")
            .filter((line) => !line.split("\t")[1].startsWith("docs/refactoring/")),
        [`M\t${FORMAT}`, `D\t${DEAD_FILE}`]
    );
});

test("nothing in the plugin starts a push, a fetch or the GitHub CLI", () => {
    const sources = [];
    const walk = (dir) => {
        for (const name of readdirSync(join(PLUGIN_ROOT, dir), { withFileTypes: true })) {
            const rel = `${dir}/${name.name}`;
            if (name.isDirectory()) {
                if (!["validators", "dev"].includes(name.name)) walk(rel);
            } else if (name.name.endsWith(".mjs")) sources.push(rel);
        }
    };
    walk("scripts");
    walk("hooks");
    assert.ok(sources.length > 20);
    for (const rel of sources) {
        const code = readFileSync(join(PLUGIN_ROOT, rel), "utf8").replace(
            /\/\*[\s\S]*?\*\/|\/\/.*/g,
            ""
        );
        assert.doesNotMatch(code, /["'`](push|fetch|pull|clone)["'`]/, rel);
        assert.doesNotMatch(code, /["'`]gh["'`]|\bgh (pr|api|repo)\b|\bfetch\(/, rel);
    }
    // The skills grant no tool that could
    for (const skill of readdirSync(join(PLUGIN_ROOT, "skills"))) {
        const head = readFileSync(join(PLUGIN_ROOT, "skills", skill, "SKILL.md"), "utf8").split(
            "---"
        )[1];
        assert.doesNotMatch(head, /git push|gh |Bash\(git/, skill);
    }
});

test("evidence restored after a work package deleted a file is still the base commit's", async () => {
    const { root } = await fixture("close");
    const rel = `${AUDIT_REL}/reconnaissance/markers.txt`;
    const original = text(root, rel);
    assert.match(original, /^packages\/web\/src\/legacy-table\.mjs:1: /m);
    assert.equal(existsSync(join(root, DEAD_FILE)), false, "the marker's file is gone");
    rmSync(join(root, rel));
    await ok(root, "inventory");
    assert.equal(text(root, rel), original);
    // And a marker line a work package edited is read as it was
    const edited = await secondPackage();
    writeFileSync(join(edited, DEAD_FILE), text(edited, DEAD_FILE).replace("TODO", "FIXME later:"));
    logImplementerEdit(edited, DEAD_FILE);
    renameSync(join(edited, rel), join(edited, `${rel}.bak`));
    await ok(edited, "inventory");
    assert.equal(text(edited, rel), text(edited, `${rel}.bak`));
    rmSync(join(edited, `${rel}.bak`));
});

// From the reviews of this phase

/** WP6 with its paths widened to the whole source folder, judged by the library directly. */
async function wideRequest(root) {
    const context = await loadContext(root);
    const wide = { id: "WP6", paths: ["packages/web/src"] };
    const judge = async (operations) => {
        requestDeadFileDeletion(root, operations);
        return (await loadRequest(context, wide, readLog(context.audit.dir))).problems;
    };
    return { context, wide, judge };
}

test("a request never leaves the repository through a link it moved, or a file it made", async () => {
    const root = await secondPackage();
    const outside = mkdtempSync(join(HOME, "..", "outside-"));
    writeFileSync(join(outside, "config"), "theirs\n");
    symlinkSync(outside, join(root, "packages/web/src/link"));
    const { context, wide, judge } = await wideRequest(root);
    // The direct way and the chained way: the link is moved first, then a file below its new name
    assert.match(
        (await judge([{ op: "move", path: DEAD_FILE, to: "packages/web/src/link/config" }]))[0],
        /lies below packages\/web\/src\/link, which is a file or a link|reached through a symbolic link/
    );
    const chained = await judge([
        { op: "move", path: "packages/web/src/link", to: "packages/web/src/b" },
        { op: "move", path: DEAD_FILE, to: "packages/web/src/b/config" },
    ]);
    assert.match(chained.join("\n"), /packages\/web\/src\/link is a symbolic link/);
    assert.match(chained.join("\n"), /is not a file git tracks|is a symbolic link/);
    assert.match(
        (await judge([{ op: "delete", path: "packages/web/src/link" }]))[0],
        /is a symbolic link: a request deletes and moves files only/
    );
    // Below a file an earlier operation made, or one that is there, is no place
    assert.match(
        (
            await judge([
                { op: "move", path: DEAD_FILE, to: "packages/web/src/t.mjs" },
                {
                    op: "move",
                    path: "packages/web/src/list.mjs",
                    to: "packages/web/src/t.mjs/x.mjs",
                },
            ])
        )[0],
        /lies below packages\/web\/src\/t\.mjs, which is a file or a link/
    );
    assert.match(
        (await judge([{ op: "move", path: DEAD_FILE, to: `${DEAD_FILE}/index.mjs` }]))[0],
        /lies below packages\/web\/src\/legacy-table\.mjs, which is a file or a link/
    );
    // A link that appears between the judgement and the move is seen where the move happens
    await judge([{ op: "move", path: DEAD_FILE, to: "packages/web/src/new/table.mjs" }]);
    const real = join(root, "packages/web/src/new");
    symlinkSync(outside, real);
    await assert.rejects(
        applyRequest(context, wide, {}, readLog(context.audit.dir)),
        /reached through a symbolic link|lies below/
    );
    assert.equal(existsSync(join(root, DEAD_FILE)), true);
    assert.deepEqual(readdirSync(outside), ["config"]);
    assert.equal(readFileSync(join(outside, "config"), "utf8"), "theirs\n");
    unlinkSync(real);
    unlinkSync(join(root, "packages/web/src/link"));
});

test("a request touches only files git tracks or the implementer wrote, and nothing git ignores", async () => {
    const root = await secondPackage();
    appendFileSync(join(root, ".gitignore"), "\nlocal.secret\nsecret/\n");
    git(root, "commit", "-q", "-m", "chore: ignore", "--", ".gitignore");
    const env = "packages/web/src/local.secret";
    writeFileSync(join(root, env), "TOKEN=1\n");
    const { judge } = await wideRequest(root);
    assert.match(
        (await judge([{ op: "delete", path: env }]))[0],
        /is a file git ignores: a request never touches one/
    );
    assert.match(
        (await judge([{ op: "move", path: env, to: "packages/web/src/notes.txt" }]))[0],
        /is a file git ignores/
    );
    assert.match(
        (
            await judge([{ op: "move", path: DEAD_FILE, to: "packages/web/src/secret/table.mjs" }])
        )[0],
        /is a path git ignores: the file would leave the diff/
    );
    assert.equal(readFileSync(join(root, env), "utf8"), "TOKEN=1\n");
    // An untracked file somebody else put there is not the implementer's to remove
    const scratch = "packages/web/src/scratch.mjs";
    writeFileSync(join(root, scratch), "export {};\n");
    assert.match(
        (await judge([{ op: "delete", path: scratch }]))[0],
        /is not a file git tracks, and not one you wrote in this work package/
    );
    // One the implementer wrote itself is
    logImplementerEdit(root, scratch);
    assert.deepEqual(await judge([{ op: "delete", path: scratch }]), []);
    if (ignoresCase(root)) {
        assert.match(
            (
                await judge([
                    { op: "move", path: DEAD_FILE, to: "packages/web/src/new.mjs" },
                    {
                        op: "move",
                        path: "packages/web/src/list.mjs",
                        to: "packages/web/src/New.mjs",
                    },
                ])
            )[0],
            /New\.mjs exists already: a move never overwrites/
        );
    }
});

test("a request does not put the implementer's name on somebody else's change, and can be withdrawn", async () => {
    const root = await secondPackage();
    // Something else deleted the file: a request to delete it finds nothing to delete
    rmSync(join(root, DEAD_FILE));
    requestDeadFileDeletion(root);
    await refused(root, ["package", "check"], /legacy-table\.mjs does not exist/);
    git(root, "checkout", "--", DEAD_FILE);
    // Something else edited it: nothing is deleted or moved in a tree that holds that
    appendFileSync(join(root, DEAD_FILE), "// edited by a shell\n");
    await refused(root, ["package", "check"], /changed without a recorded edit by the implementer/);
    assert.equal(existsSync(join(root, DEAD_FILE)), true);
    assert.equal(existsSync(join(root, REQUEST)), true, "the request was not taken up");
    git(root, "checkout", "--", DEAD_FILE);

    // A request that is not accepted is withdrawn with an empty one
    requestDeadFileDeletion(root, [{ op: "delete", path: "README.md" }]);
    await refused(root, ["package", "check"], /outside the work package's paths/);
    requestDeadFileDeletion(root, []);
    assert.doesNotMatch(await ok(root, "status"), /Your file request is not accepted/);
    await refused(root, ["package", "check"], /nothing has changed inside its paths/);
    assert.equal(existsSync(join(root, REQUEST)), false);
    assert.equal(existsSync(join(root, DEAD_FILE)), true);
});

test("a commit the repository's hooks refuse can be tried again, also when it deletes a file", async () => {
    const root = await secondPackage();
    requestDeadFileDeletion(root);
    await ok(root, "package", "check");
    await ok(root, "advance");
    writeAs(
        root,
        "refactoring-verifier",
        `${AUDIT_REL}/verifications/WP6.verification.json`,
        verification(entryOf(root, "WP6").diffHash, "pass", "WP6")
    );
    const hook = join(root, ".git/hooks/pre-commit");
    writeFileSync(hook, "#!/bin/sh\necho no >&2\nexit 1\n", { mode: 0o755 });
    const head = git(root, "rev-parse", "HEAD");
    const failed = await cli(root, "package", "settle");
    assert.notEqual(failed.code, 0);
    assert.equal(git(root, "rev-parse", "HEAD"), head);
    assert.equal(git(root, "diff", "--cached", "--name-only"), "", "nothing is left staged");
    assert.equal(entryOf(root, "WP6").status, "implemented");
    assert.notEqual((await cli(root, "package", "settle")).code, 0, "and again");
    rmSync(hook);
    assert.match(await ok(root, "package", "settle"), /^settled: WP6 is committed/);
    assert.equal(
        git(root, "show", "--name-status", "--format=", "HEAD", "--", "packages"),
        `D\t${DEAD_FILE}`
    );

    // What a run that died between staging and committing left in the index is no obstacle
    const { root: staged } = await fixture("verification");
    git(staged, "add", "--", FORMAT);
    writeAs(
        staged,
        "refactoring-verifier",
        VERIFICATION,
        verification(entryOf(staged, "WP1").diffHash)
    );
    assert.match(await ok(staged, "package", "settle"), /^settled: WP1 is committed/);
});

test("a work package starts from a clean tree, and a drop undoes only what the implementer changed", async () => {
    const { root } = await fixture("second-package");
    writeFileSync(join(root, DEAD_FILE), "// the operator's own edit\n");
    await refused(
        root,
        ["package", "start"],
        /the working tree holds changes no work package made \(packages\/web\/src\/legacy-table\.mjs\)/
    );
    git(root, "checkout", "--", DEAD_FILE);
});

test("a drop keeps binary content, never overwrites an earlier kept diff, and leaves what is not the implementer's", async () => {
    const { dropPackages } = await import("../scripts/lib/packages.mjs");
    const { root } = await fixture("implementation");
    // The plan gives WP1 one file: widen what the state's package covers through the library
    removeDeadExport(root);
    const evidence = join(root, AUDIT_REL, "evidence/packages");
    mkdirSync(evidence, { recursive: true });
    writeFileSync(join(evidence, "WP1.dropped.diff"), "an earlier run's whole diff\n");
    prompt(root, "/refactor:drop WP1 not needed");
    const [done] = await dropPackages(await loadContext(root), { home: HOME });
    assert.equal(done.kept, `${AUDIT_REL}/evidence/packages/WP1.dropped-2.diff`);
    assert.equal(
        readFileSync(join(evidence, "WP1.dropped.diff"), "utf8"),
        "an earlier run's whole diff\n"
    );
    assert.match(
        readFileSync(join(root, done.kept), "utf8"),
        /^-export function formatLegacyDate/m
    );
    assert.deepEqual([done.undone, done.left], [[FORMAT], []]);

    // A change under the paths that the implementer did not make stays, and is named
    const other = await fixture("implementation");
    writeFileSync(join(other.root, FORMAT), `${text(other.root, FORMAT)}// by a shell\n`);
    prompt(other.root, "/refactor:drop WP1 not needed");
    const out = await ok(other.root, "package", "drop");
    assert.match(out, /^dropped: WP1 \(not needed\)$/m);
    assert.match(
        out,
        /left as they are, not changed by the implementer: packages\/core\/src\/format\.mjs/
    );
    assert.match(text(other.root, FORMAT), /\/\/ by a shell/);
    assert.match(await ok(other.root, "status"), /changes outside the active work package/);

    // Binary content is in the kept diff
    const { workingDiff } = await import("../scripts/lib/git.mjs");
    const bin = await fixture("implementation");
    writeFileSync(join(bin.root, "packages/core/src/blob.bin"), Buffer.from([0, 1, 2, 255, 0, 7]));
    assert.match(workingDiff(bin.root, ["packages/core/src"]), /Binary files/);
    assert.match(
        workingDiff(bin.root, ["packages/core/src"], { binary: true }),
        /GIT binary patch/
    );
});

test("a decision belongs to the approval it was typed under, and a committed work package is not dropped", async () => {
    const { root } = await fixture("implementation");
    prompt(root, "/refactor:drop WP1 not needed");
    assert.match(await ok(root, "status"), /the operator dropped WP1/);
    // The same audit id approved again (an audit given up and started anew): another approval
    const record = recordFile(root, AUDIT_ID, HOME);
    const approval = JSON.parse(readFileSync(record, "utf8"));
    writeFileSync(record, JSON.stringify({ ...approval, approvedAt: "2026-02-02T00:00:00.000Z" }));
    const status = await ok(root, "status");
    assert.doesNotMatch(status, /dropped/);
    assert.match(status, /agent: refactor:refactoring-implementer/);

    // A run that died between the commit and its record: the commit is there, a drop is refused
    const died = await fixture("verification");
    const before = text(died.root, `${AUDIT_REL}/state.json`);
    writeAs(
        died.root,
        "refactoring-verifier",
        VERIFICATION,
        verification(entryOf(died.root, "WP1").diffHash)
    );
    await ok(died.root, "package", "settle");
    writeFileSync(join(died.root, AUDIT_REL, "state.json"), before);
    assert.match(
        prompt(died.root, "/refactor:drop WP1 too late").output.reason,
        /WP1 is committed already \(its commit is the branch's last one\)/
    );
    assert.match(await ok(died.root, "package", "settle"), /^settled: WP1 is committed/);

    // A drop that was recorded while the commit was made gives nothing up
    const raced = await fixture("second-package");
    const { fingerprint, approvedAt } = JSON.parse(
        readFileSync(recordFile(raced.root, AUDIT_ID, HOME), "utf8")
    );
    const file = decisionsFile(raced.root, AUDIT_ID, HOME);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(
        file,
        JSON.stringify({
            schemaVersion: 1,
            auditId: AUDIT_ID,
            decisions: [
                {
                    kind: "drop",
                    workPackageId: "WP1",
                    reason: "typed during the commit",
                    at: "2026-01-01T00:00:01.000Z",
                    approval: fingerprint,
                    approvedAt,
                },
            ],
        })
    );
    assert.doesNotMatch(await ok(raced.root, "status"), /dropped/);
    assert.match(await ok(raced.root, "package", "start"), /WP6$/);
});

test("an entry appended after a torn line is its own line", async () => {
    const { root } = await fixture("implementation");
    const dir = join(root, AUDIT_REL, "read-log");
    const entry = { agent: "torn", role: "refactoring-implementer", event: "write", path: FORMAT };
    appendLog(join(root, AUDIT_REL), entry);
    appendFileSync(join(dir, "torn.jsonl"), '{"agent":"torn","role":"refac');
    appendLog(join(root, AUDIT_REL), entry);
    assert.equal(readLog(join(root, AUDIT_REL)).filter(({ agent }) => agent === "torn").length, 2);
    assert.doesNotMatch(await ok(root, "status"), /damaged/);
    // A whole line that only lacks its end is kept
    const whole = JSON.stringify({ ...entry, at: "2026-01-01T00:00:00.000Z" });
    appendFileSync(join(dir, "torn.jsonl"), whole);
    appendLog(join(root, AUDIT_REL), entry);
    assert.equal(readLog(join(root, AUDIT_REL)).filter(({ agent }) => agent === "torn").length, 4);
    assert.doesNotMatch(await ok(root, "status"), /damaged/);
});

test("a check that undoes the change leaves nothing to verify", async () => {
    const { root } = await fixture("implementation", undefined, {
        name: "undoing-check",
        configure: (config) =>
            config.checks.impacted.push({ command: `git checkout -- ${FORMAT}` }),
    });
    removeDeadExport(root);
    await refused(
        root,
        ["package", "check"],
        /after the checks nothing is left of the change \(a check that rewrites files undid it\)/
    );
    assert.equal(entryOf(root, "WP1").status, "active");
});

test("the text of the commit message is the implementer's, judged with the change and committed below the subject", async () => {
    const root = await failedVerification();
    const request = (extra) =>
        writeAs(root, "refactoring-implementer", `${AUDIT_REL}/requests/WP1.files.json`, {
            schemaVersion: 1,
            auditId: AUDIT_ID,
            workPackageId: "WP1",
            operations: [],
            ...extra,
        });
    const failed = entryOf(root, "WP1").failedDiffHash;
    assert.match(await ok(root, "status"), /put that text in "commitBody" of the same request/);
    // The same change without a new text is still the one the verifier failed
    await refused(root, ["package", "check"], /this is the change the verification failed/);
    request({ commitBody: "Surviving test: tests/format.test.mjs\nNothing else covers it." });
    assert.match(await ok(root, "status"), /run: .* package check/);
    assert.match(
        await ok(root, "package", "check"),
        /^file request: recorded the text of the commit message$/m
    );
    assert.notEqual(entryOf(root, "WP1").diffHash, failed);
    const message = text(root, `${AUDIT_REL}/evidence/packages/WP1.commit.txt`);
    assert.match(message, /^refactor: .* WP1\)\n\nSurviving test: tests\/format\.test\.mjs\n/);
    await ok(root, "advance");
    assert.match(
        await ok(root, "status"),
        /The message the change is committed with: .*WP1\.commit\.txt/
    );
    writeAs(
        root,
        "refactoring-verifier",
        VERIFICATION,
        verification(entryOf(root, "WP1").diffHash)
    );
    await ok(root, "package", "settle");
    assert.equal(git(root, "log", "-1", "--format=%B"), message.trim());
});

test("a run the orchestrator did itself reaches the verifier, for the change that was checked only", async () => {
    const { root } = await fixture("implementation");
    const outside = mkdtempSync(join(HOME, "runs-"));
    const log = join(outside, "db.txt");
    writeFileSync(log, "$ npm run test:db\nexit code: 0\n45 tests passed\n");
    await refused(root, ["package", "evidence", log], /has not passed its check/);
    removeDeadExport(root);
    await ok(root, "package", "check");
    await ok(root, "advance");
    assert.doesNotMatch(await ok(root, "status"), /Further runs/);

    const runs = `${AUDIT_REL}/evidence/packages/WP1.runs.txt`;
    await refused(root, ["package", "evidence"], /an absolute path/);
    await refused(root, ["package", "evidence", join(outside, "none.txt")], /does not exist/);
    await refused(root, ["package", "evidence", join(root, "notes.txt")], /inside the repository/);
    writeFileSync(join(outside, ".env"), "SECRET=1\n");
    await refused(root, ["package", "evidence", join(outside, ".env")], /\.txt or \.log/);
    symlinkSync(join(outside, ".env"), join(outside, "link.txt"));
    await refused(root, ["package", "evidence", join(outside, "link.txt")], /not a regular file/);
    assert.equal(existsSync(join(root, runs)), false);

    await ok(root, "package", "evidence", log);
    await ok(root, "package", "evidence", log);
    assert.match(text(root, runs), /the plugin's CLI did not run them/);
    assert.equal(text(root, runs).match(/45 tests passed/g).length, 2);
    assert.match(await ok(root, "status"), /the CLI did not run them\): .*WP1\.runs\.txt/);

    // Another change: the record no longer speaks for it
    writeFileSync(
        join(root, runs),
        text(root, runs).replace(/diffHash \w{8}/, "diffHash 00000000")
    );
    assert.doesNotMatch(await ok(root, "status"), /Further runs/);
    // What was changed after the check has no record at all
    appendFileSync(join(root, FORMAT), "// later\n");
    await refused(root, ["package", "evidence", log], /changed after it was checked/);
});
