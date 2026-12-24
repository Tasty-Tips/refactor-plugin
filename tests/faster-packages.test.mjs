/**
 * What makes a work package cheap for the orchestrator: a command that goes on to the next
 * agent by itself and passes every gate on the way, briefs in files, and a failed check that
 * names its errors.
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";

import {
    removeDeadExport,
    requestDeadFileDeletion,
    verification,
    writeAs,
} from "../evals/lib/scaffold.mjs";
import { excerpt } from "../scripts/lib/checks.mjs";
import {
    AUDIT_REL,
    HOME,
    cleanup,
    cli,
    fixture,
    hook,
    verdict,
    write,
} from "./helpers/fixture.mjs";

after(cleanup);

const SESSION = "session-fast";
const state = (root) => JSON.parse(readFileSync(join(root, AUDIT_REL, "state.json"), "utf8"));
const entryOf = (root, id) => state(root).workPackages.find((entry) => entry.id === id);
const run = (root, ...argv) => cli(root, ...argv, "--session", SESSION);
const mark = (root) => hook("approval", { prompt: "/refactor:audit", session_id: SESSION }, root);
const judge = (root, id, outcome) =>
    writeAs(
        root,
        "refactoring-verifier",
        `${AUDIT_REL}/verifications/${id}.verification.json`,
        verification(entryOf(root, id).diffHash, outcome, id)
    );

test("an output that is kept in part keeps the errors that are far from its end", () => {
    const noise = "ok 1 - fine\n".repeat(2000);
    const text = `src/a.ts(3,4): \u001b[31merror\u001b[0m TS2322: no string\n${noise}the end`;
    assert.match(excerpt(text, true), /^Lines further up .*\nsrc\/a\.ts\(3,4\): error TS2322/);
    assert.match(excerpt(text, true), /the end$/);
    assert.equal(excerpt(text, false), text.slice(-4000), "a check that passed: its end");
    assert.equal(excerpt("short error", true), "short error");
    const many = excerpt(`${"error: x\n".repeat(5000)}${noise}`, true);
    assert.match(many, /the first 80 of 5000/);
    assert.ok(many.length < 13_000);
});

test("one command between two agents: check to the verifier, settle to the next implementer", async () => {
    const { root } = await fixture("approved");
    mark(root);
    const first = (await run(root, "status")).out;
    assert.match(first, /run: node ".*" advance --session session-fast --continue$/m);
    // From your own shell a command is that command and no more
    assert.doesNotMatch((await cli(root, "status")).out, /--continue|Your whole brief is/);

    const started = await run(root, "advance", "--continue");
    assert.equal(started.code, 0, started.err);
    assert.equal(state(root).activeWorkPackage, "WP1");
    assert.match(started.out, /agent: refactor:refactoring-implementer/);
    assert.match(started.out, /run: .* package check --session session-fast --continue$/m);

    const [, brief] = /Your whole brief is the file (\S+\.md)\./.exec(started.out);
    const said = readFileSync(brief, "utf8");
    assert.match(said, /You may change only: packages\/core\/src\/format\.mjs/);
    assert.doesNotMatch(started.out, /You may change only/, "the brief is not in the output");
    for (const agent of ["refactoring-implementer", "refactoring-verifier", null])
        assert.equal(
            verdict(hook("write-guard", write(agent, brief), root)).decision,
            "deny",
            "nobody rewrites a brief"
        );

    removeDeadExport(root);
    const checked = await run(root, "package", "check", "--continue");
    assert.equal(checked.code, 0, checked.err);
    assert.match(
        checked.out,
        /^checked: WP1 [\s\S]*^criterion: .+[\s\S]*^advanced: implementation → verification/m
    );
    assert.match(checked.out, /agent: refactor:refactoring-verifier/);
    assert.equal(state(root).stage, "verification", "it stops at the verifier");
    assert.equal(entryOf(root, "WP1").status, "implemented");

    // Without a verdict nothing is settled, however the caller goes on
    const early = await run(root, "package", "settle", "--continue");
    assert.equal(early.code, 1);
    assert.match(early.out, /agent: refactor:refactoring-verifier/, "the status follows a refusal");
    assert.equal(entryOf(root, "WP1").status, "implemented");

    judge(root, "WP1", "pass");
    const settled = await run(root, "package", "settle", "--continue");
    assert.equal(settled.code, 0, settled.err);
    assert.match(settled.out, /settled: WP1 is committed/);
    assert.match(settled.out, /active work package: WP6/);
    assert.match(settled.out, /agent: refactor:refactoring-implementer/);
    const files = execFileSync("git", ["log", "--name-only", "--format="], {
        cwd: root,
        encoding: "utf8",
    });
    assert.doesNotMatch(files, /\/work\//, "working files are never committed");
});

test("going on ends at a failed verdict, and at the closing checks", async () => {
    const { root } = await fixture("verification");
    mark(root);
    judge(root, "WP1", "fail");
    const failed = await run(root, "package", "settle", "--continue");
    assert.equal(failed.code, 0, failed.err);
    assert.match(failed.out, /settled: verification of WP1 is fail/);
    assert.match(failed.out, /agent: refactor:refactoring-implementer/);
    assert.equal(entryOf(root, "WP1").verificationFailures, 1);

    const { root: last } = await fixture("second-package");
    mark(last);
    await run(last, "package", "start");
    requestDeadFileDeletion(last);
    assert.equal((await run(last, "package", "check", "--continue")).code, 0);
    judge(last, "WP6", "pass");
    const done = await run(last, "package", "settle", "--continue");
    assert.equal(done.code, 0, done.err);
    assert.equal(state(last).stage, "close");
    assert.match(done.out, /run: .* report --session session-fast --continue$/m);
    assert.equal(state(last).closing, undefined, "the closing checks are a step of their own");
    const closed = await run(last, "report", "--continue");
    assert.equal(closed.code, 0, closed.err);
    assert.equal(state(last).stage, "closed");
});

test("a check that fails far from its end tells the implementer why, and going on does not repeat it", async () => {
    const { root } = await fixture("approved", undefined, {
        name: "long-check",
        configure: (config) =>
            config.checks.impacted.push({
                command: `node -e "const f=require('node:fs').readFileSync('packages/core/src/format.mjs','utf8');if(!f.includes('2020-03-07')){console.log('format.mjs(1,1): error TS1: the cause');for(let i=0;i<999;i++)console.log('step '+i+' passed');process.exitCode=1}"`,
            }),
    });
    mark(root);
    await run(root, "advance", "--continue");
    removeDeadExport(root);
    const failed = await run(root, "package", "check", "--continue");
    assert.equal(failed.code, 1);
    assert.match(failed.err, /check failed \(exit 1\)/);
    assert.match(failed.out, /agent: refactor:refactoring-implementer/);
    const kept = readFileSync(join(root, AUDIT_REL, "evidence/packages/WP1.checks.txt"), "utf8");
    assert.match(kept, /error TS1: the cause/);
    const [, whole] = /The whole output, .*: (\S+)$/m.exec(kept);
    assert.match(readFileSync(join(root, whole), "utf8"), /step 0 passed\n[\s\S]*step 998 passed/);
});

test("--continue adds nothing to a command that changes no audit, and does not get past the hooks' marker", async () => {
    const { root } = await fixture("approved");
    const before = state(root);
    const refused = await run(root, "advance", "--continue");
    assert.equal(refused.code, 1);
    assert.match(refused.err, /left no record of session/);
    assert.equal(refused.out, "");
    await cli(root, "status", "--continue");
    assert.deepEqual(state(root), before);
});
