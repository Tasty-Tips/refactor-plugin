/**
 * Implementing ahead (`parallelPackages`): implementers side by side in worktrees of their own,
 * landing one at a time in the audit's tree. What must hold: two work packages that touch the
 * same files are never worked on together, a dependency is committed first, no agent writes
 * outside its own lane and paths, a run that died is continued, nothing unlogged is taken
 * over, and the commits are those of a run without lanes.
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { after, test } from "node:test";

import { PLAN, REVIEW_A1, REVIEW_A2, verification, writeAs } from "../evals/lib/scaffold.mjs";
import { beginAhead, laneBrief, survey, takeLane, waitForLane } from "../scripts/lib/ahead.mjs";
import { approve } from "../scripts/lib/approval.mjs";
import { removeWorktree } from "../scripts/lib/git.mjs";
import { loadContext } from "../scripts/lib/project.mjs";
import {
    AUDIT_ID,
    AUDIT_REL,
    HOME,
    cleanup,
    cli,
    fixture,
    hook,
    verdict,
} from "./helpers/fixture.mjs";

const SESSION = "session-ahead";
const FORMAT = "packages/core/src/format.mjs";
const DEAD = "packages/web/src/legacy-table.mjs";
const CHUNK = "packages/core/src/chunk.mjs";
const roots = [];
after(() => {
    for (const root of roots)
        if (existsSync(join(root, AUDIT_REL, "state.json")))
            for (const lane of [
                ...(state(root).ahead ?? []),
                ...state(root).workPackages.flatMap(({ landing }) => landing ?? []),
            ])
                removeWorktree(root, lane.path);
    cleanup();
});

const git = (root, ...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const state = (root) => JSON.parse(readFileSync(join(root, AUDIT_REL, "state.json"), "utf8"));
const laneOf = (root, id) => state(root).ahead?.find((lane) => lane.id === id);
const entryOf = (root, id) => state(root).workPackages.find((entry) => entry.id === id);
const run = (root, ...argv) => cli(root, ...argv, "--session", SESSION);
const ok = async (root, ...argv) => {
    const { code, out, err } = await run(root, ...argv);
    assert.equal(code, 0, `${argv.join(" ")}: ${err}\n${out}`);
    return out;
};
const options = { home: HOME, session: SESSION };
const mark = (root) => hook("approval", { prompt: "/refactor:audit", session_id: SESSION }, root);

/** The approved fixture with lanes; `initiatives` approves others than the recommended. */
async function lanes(width = 2, initiatives = undefined) {
    const configure = (config) => {
        config.parallelPackages = width;
    };
    const variant = { name: `lanes-${width}`, configure };
    const { root } = await fixture(initiatives ? "approval" : "approved", undefined, variant);
    roots.push(root);
    mark(root);
    if (initiatives) {
        const digest = /^Digest: (\S+)$/m.exec(await ok(root, "digest", "--select", initiatives));
        await approve(await loadContext(root), digest[1], { home: HOME });
    }
    return root;
}

const as = (agent, tool, path, extra = {}) => ({
    tool_name: tool,
    tool_input: { file_path: path },
    agent_type: "refactor:refactoring-implementer",
    agent_id: agent,
    ...extra,
});
const reads = (root, agent, path) => hook("read-log", as(agent, "Read", path), root);
const guard = (root, agent, path) => verdict(hook("write-guard", as(agent, "Edit", path), root));
/** Writes a file as an agent does: past the guard, then logged. */
function edits(root, agent, path, text) {
    const { decision, reason } = guard(root, agent, path);
    assert.equal(decision, "allow", reason);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, text);
    hook("read-log", as(agent, "Edit", path), root);
}
const ends = (root, agent) =>
    hook("agent-end", { agent_type: "refactor:refactoring-implementer", agent_id: agent }, root);
const briefOf = (root, id) => join(root, AUDIT_REL, "work", laneBrief(laneOf(root, id)));
const withoutLegacyDate = (text) =>
    `${text.slice(0, text.indexOf("\n/** 2020-03-07")).trimEnd()}\n`;
const request = (id, operations) =>
    JSON.stringify({ schemaVersion: 1, auditId: AUDIT_ID, workPackageId: id, operations });

function doFormat(root, agent) {
    const file = join(laneOf(root, "WP1").path, FORMAT);
    reads(root, agent, briefOf(root, "WP1"));
    edits(root, agent, file, withoutLegacyDate(readFileSync(file, "utf8")));
    ends(root, agent);
}
function doDeletion(root, agent) {
    reads(root, agent, briefOf(root, "WP6"));
    edits(
        root,
        agent,
        join(root, AUDIT_REL, "requests/WP6.files.json"),
        request("WP6", [{ op: "delete", path: DEAD }])
    );
    ends(root, agent);
}
const judge = (root, id, outcome = "pass") =>
    writeAs(root, "refactoring-verifier", `${AUDIT_REL}/verifications/${id}.verification.json`, {
        ...verification(entryOf(root, id).diffHash, outcome, id),
        criteria: PLAN.workPackages
            .find((wp) => wp.id === id)
            .acceptanceCriteria.map((criterion) => ({
                criterion,
                met: outcome === "pass",
                evidence: "Read in the diff.",
            })),
    });

test("two packages are implemented at once, land one at a time, and give the tree of a serial run", async () => {
    const root = await lanes();
    const begun = await ok(root, "advance", "--continue");
    assert.match(begun, /implemented ahead from here: WP1, WP6/);
    assert.equal(
        (begun.match(/agent: refactor:refactoring-implementer .*\| background/g) ?? []).length,
        2
    );
    assert.match(begun, /run: .* package wait --session session-ahead --continue$/m);
    assert.equal(state(root).activeWorkPackage, null);
    assert.match(readFileSync(briefOf(root, "WP1"), "utf8"), /worktree of your own/);
    assert.doesNotMatch(await ok(root, "status"), /agent:/, "an agent is named once");

    doDeletion(root, "agent-b");
    const second = await ok(root, "package", "wait", "--continue");
    assert.match(second, /implemented ahead: WP6[\s\S]*taken over: WP6[\s\S]*checked: WP6/);
    assert.match(second, /agent: refactor:refactoring-verifier/);
    assert.equal(existsSync(join(root, DEAD)), false);
    assert.match(readFileSync(join(root, FORMAT), "utf8"), /2020-03-07/, "WP1 is not here yet");

    // While WP6 is judged, WP1 is finished in its lane
    doFormat(root, "agent-a");
    judge(root, "WP6");
    const third = await ok(root, "package", "settle", "--continue");
    assert.match(third, /settled: WP6 is committed[\s\S]*taken over: WP1[\s\S]*checked: WP1/);
    judge(root, "WP1");
    await ok(root, "package", "settle", "--continue");
    assert.equal(state(root).stage, "close");
    assert.equal(git(root, "worktree", "list").split("\n").length, 1, "no lane is left");

    const { root: serial } = await fixture("close");
    const source = (at) => git(at, "ls-tree", "-r", "HEAD", "packages");
    assert.equal(source(root), source(serial));
    assert.equal(entryOf(root, "WP1").commit === entryOf(root, "WP6").commit, false);
});

test("an implementer writes in its own lane, in its own paths, and nowhere else", async () => {
    const root = await lanes();
    await ok(root, "advance", "--continue");
    const [own, other] = ["WP1", "WP6"].map((id) => laneOf(root, id).path);
    assert.match(guard(root, "agent-a", join(own, FORMAT)).reason, /before it has read its brief/);
    reads(root, "agent-a", briefOf(root, "WP1"));
    assert.equal(guard(root, "agent-a", join(own, FORMAT)).decision, "allow");
    for (const path of [
        join(root, FORMAT),
        join(own, DEAD),
        join(own, ".git"),
        join(own, "packages/core/src/../../../package.json"),
        join(other, FORMAT),
        join(other, DEAD),
        join(root, AUDIT_REL, "requests/WP6.files.json"),
        join(root, AUDIT_REL, "state.json"),
        join(HOME, "x"),
    ])
        assert.equal(guard(root, "agent-a", path).decision, "deny", path);
    // A brief binds the first agent that reads it, and an agent stays with its first
    reads(root, "agent-x", briefOf(root, "WP1"));
    assert.equal(guard(root, "agent-x", join(own, FORMAT)).decision, "deny");
    reads(root, "agent-a", briefOf(root, "WP6"));
    assert.equal(guard(root, "agent-a", join(other, DEAD)).decision, "deny");
    // Reading: its own worktree, not the audit's tree
    const opens = (path) => verdict(hook("read-allow", as("agent-a", "Read", path), root)).decision;
    assert.equal(opens(join(own, "package.json")), "allow");
    assert.equal(opens(join(root, "package.json")), "deny");
    const search = (input) =>
        verdict(hook("search-guard", { ...as("agent-a", "Grep", ""), tool_input: input }, root))
            .decision;
    assert.equal(search({ pattern: "x", path: own }), "allow");
    assert.equal(search({ pattern: "x" }), "deny");
});

test("a dependency lands first, and packages that share a file are never worked on together", async () => {
    const root = await lanes(4, "I1,I2,I3");
    await ok(root, "advance", "--continue");
    const at = async () =>
        (await survey(await loadContext(root), options)).lanes.map((l) => l.lane.id);
    assert.deepEqual(await at(), ["WP1", "WP2", "WP4"], "WP3 needs WP2");
    const lane = laneOf(root, "WP2").path;
    reads(root, "agent-c", briefOf(root, "WP2"));
    const index = join(lane, "packages/core/src/index.mjs");
    edits(root, "agent-c", join(lane, CHUNK), "export const chunk = (list) => [list];\n");
    edits(root, "agent-c", index, `${readFileSync(index, "utf8")}export * from "./chunk.mjs";\n`);
    ends(root, "agent-c");
    await ok(root, "package", "wait", "--continue");
    assert.equal(laneOf(root, "WP3"), undefined);
    judge(root, "WP2");
    await ok(root, "package", "settle", "--continue");
    assert.ok(existsSync(join(laneOf(root, "WP3").path, CHUNK)), "WP3 starts from WP2's commit");

    const off = await loadContext(root);
    off.config.parallelPackages = 1;
    assert.equal(await survey(off, options), null, "off without the config");
});

test("of two packages on one file the later in the plan waits until the earlier is committed", async () => {
    const configure = (config) => {
        config.parallelPackages = 4;
    };
    const { root } = await fixture("consolidation", undefined, { name: "lanes-4", configure });
    roots.push(root);
    mark(root);
    const plan = structuredClone(PLAN);
    plan.workPackages.find(({ id }) => id === "WP2").paths.push(FORMAT);
    for (const [id, role, reviewed] of [
        ["A1-quality", "findings-reviewer", REVIEW_A1],
        ["A2-domain", "findings-reviewer", REVIEW_A2],
    ])
        if (!existsSync(join(root, AUDIT_REL, `reviews/${id}.review.json`)))
            writeAs(root, role, `${AUDIT_REL}/reviews/${id}.review.json`, reviewed);
    writeAs(root, "refactoring-architect", `${AUDIT_REL}/plan.json`, plan);
    if (state(root).stage === "consolidation") await ok(root, "advance");
    const digest = /^Digest: (\S+)$/m.exec(await ok(root, "digest", "--select", "I1,I2"));
    await approve(await loadContext(root), digest[1], { home: HOME });
    await ok(root, "advance", "--continue");
    assert.deepEqual(
        state(root).ahead.map(({ id }) => id),
        ["WP1"]
    );
    doFormat(root, "agent-a");
    await ok(root, "package", "wait", "--continue");
    assert.equal(state(root).ahead.length, 0, "not while WP1 is checked and judged");
    judge(root, "WP1");
    await ok(root, "package", "settle", "--continue");
    assert.deepEqual(
        state(root).ahead.map(({ id }) => id),
        ["WP2"]
    );
    assert.equal(laneOf(root, "WP2").base, entryOf(root, "WP1").commit);
});

test("what no hook saw written is not taken over: the package is implemented in the audit's tree", async () => {
    const root = await lanes();
    await ok(root, "advance", "--continue");
    writeFileSync(join(laneOf(root, "WP1").path, "packages/core/src/planted.mjs"), "x\n");
    doFormat(root, "agent-a");
    const out = await ok(root, "package", "start");
    assert.match(out, /not taken over: what was done ahead for WP1 \(it changed .*planted/);
    assert.equal(git(root, "status", "--porcelain", "packages"), "");
    assert.equal(entryOf(root, "WP1").landing, undefined);
    assert.match(await ok(root, "status"), /agent: refactor:refactoring-implementer/);

    const unlogged = await lanes();
    await ok(unlogged, "advance", "--continue");
    const file = join(laneOf(unlogged, "WP1").path, FORMAT);
    reads(unlogged, "agent-a", briefOf(unlogged, "WP1"));
    writeFileSync(file, "nobody wrote this\n");
    ends(unlogged, "agent-a");
    assert.match(await ok(unlogged, "package", "start"), /changed without a recorded edit/);
});

test("a run that died between taking a lane and copying it is continued", async () => {
    const root = await lanes();
    await ok(root, "advance", "--continue");
    doFormat(root, "agent-a");
    assert.equal(await takeLane(await loadContext(root), options), "WP1");
    assert.ok(entryOf(root, "WP1").landing);
    assert.match(await ok(root, "status"), /are not taken over yet[\s\S]*package start/);
    assert.match(
        await ok(root, "package", "start", "--continue"),
        /taken over: WP1[\s\S]*checked: WP1/
    );
    assert.equal(entryOf(root, "WP1").status, "implemented");
});

test("a lost agent is replaced once, then its package is done in the audit's tree", async () => {
    const root = await lanes(2, "I1");
    await ok(root, "advance", "--continue");
    const first = laneOf(root, "WP1").path;
    reads(root, "agent-a", briefOf(root, "WP1"));
    const later = (minutes) => ({ ...options, now: new Date(Date.now() + minutes * 60_000) });
    const again = await beginAhead(await loadContext(root), later(30));
    assert.deepEqual(again, { begun: ["WP1"], lost: ["WP1"] });
    assert.equal(existsSync(first), false);
    assert.notEqual(basename(laneOf(root, "WP1").path), basename(first));
    assert.match(guard(root, "agent-a", join(first, FORMAT)).reason, /taken over or given up/);
    // The session ended: its agents did too
    const other = await beginAhead(await loadContext(root), { ...options, session: "another" });
    assert.deepEqual(other, { begun: [], lost: ["WP1"] });
    assert.deepEqual(state(root).notAhead, ["WP1"]);
    assert.match(await ok(root, "status"), /run: .* package start/);
    assert.match(await ok(root, "package", "start"), /^active work package: WP1$/m);
});

test("waiting ends when an agent does, and when the time is up", async () => {
    const root = await lanes();
    await ok(root, "advance", "--continue");
    const patient = { ...options, patience: 60, pause: 10 };
    assert.deepEqual(await waitForLane(await loadContext(root), patient), []);
    const waiting = waitForLane(await loadContext(root), { ...patient, patience: 60_000 });
    doFormat(root, "agent-a");
    assert.deepEqual(await waiting, ["WP1"]);
});

test("a dropped package's lane is thrown away", async () => {
    const root = await lanes();
    await ok(root, "advance", "--continue");
    const lane = laneOf(root, "WP6").path;
    hook("approval", { prompt: "/refactor:drop WP6 not worth it", session_id: SESSION }, root);
    await ok(root, "package", "drop");
    assert.equal(existsSync(lane), false);
    assert.equal(laneOf(root, "WP6"), undefined);
    assert.equal(entryOf(root, "WP6").status, "dropped");
});

test("an autonomous audit works ahead as well and does not count waiting as standing still", async () => {
    const root = await lanes();
    const typed = `/refactor:audit --autonomous --id ${AUDIT_ID}`;
    const { output } = hook("approval", { prompt: typed, session_id: SESSION }, root);
    assert.match(output.systemMessage, /has autonomous mode/);
    await ok(root, "advance", "--continue");
    assert.equal(state(root).ahead.length, 2);
    for (let round = 0; round < 8; round += 1)
        assert.doesNotMatch(await ok(root, "status"), /stopped:/);
    doDeletion(root, "agent-b");
    assert.match(await ok(root, "package", "wait", "--continue"), /taken over: WP6/);
});

test("files with brackets in their names go through lanes, checks and commits as plain names", async () => {
    // `[id].mjs` as a pattern matches `i.mjs`: the neighbour must never be taken for it
    const [ROUTE, DECOY] = ["[id].mjs", "i.mjs"].map((name) => `packages/web/app/post/${name}`);
    const configure = (config) => {
        config.parallelPackages = 2;
    };
    const { root } = await fixture("consolidation", undefined, { name: "lanes-2", configure });
    roots.push(root);
    mark(root);
    const plan = structuredClone(PLAN);
    plan.workPackages.find(({ id }) => id === "WP2").paths.push(ROUTE, DECOY);
    const later = plan.workPackages.find(({ id }) => id === "WP3");
    later.paths.push(ROUTE);
    for (const [id, reviewed] of [
        ["A1-quality", REVIEW_A1],
        ["A2-domain", REVIEW_A2],
    ])
        if (!existsSync(join(root, AUDIT_REL, `reviews/${id}.review.json`)))
            writeAs(root, "findings-reviewer", `${AUDIT_REL}/reviews/${id}.review.json`, reviewed);
    writeAs(root, "refactoring-architect", `${AUDIT_REL}/plan.json`, plan);
    if (state(root).stage === "consolidation") await ok(root, "advance");
    const digest = /^Digest: (\S+)$/m.exec(await ok(root, "digest", "--select", "I2"));
    await approve(await loadContext(root), digest[1], { home: HOME });
    await ok(root, "advance", "--continue");

    // New files, in a new folder
    const first = laneOf(root, "WP2").path;
    reads(root, "agent-a", briefOf(root, "WP2"));
    const index = join(first, "packages/core/src/index.mjs");
    edits(root, "agent-a", join(first, CHUNK), "export const chunk = (list) => [list];\n");
    edits(root, "agent-a", index, `${readFileSync(index, "utf8")}export * from "./chunk.mjs";\n`);
    edits(root, "agent-a", join(first, ROUTE), "export const route = 1;\n");
    edits(root, "agent-a", join(first, DECOY), "export const decoy = 1;\n");
    ends(root, "agent-a");
    assert.match(await ok(root, "package", "wait", "--continue"), /taken over: WP2/);
    assert.equal(entryOf(root, "WP2").landing, undefined);
    judge(root, "WP2");
    await ok(root, "package", "settle", "--continue");
    assert.match(git(root, "show", `HEAD:${ROUTE}`), /route = 1/);

    // A tracked one, whose neighbour is outside the work package's paths
    const second = laneOf(root, "WP3").path;
    reads(root, "agent-b", briefOf(root, "WP3"));
    const refused = guard(root, "agent-b", join(second, DECOY));
    assert.equal(refused.decision, "deny");
    assert.match(refused.reason, /may change only .*\[id\]\.mjs/);
    edits(root, "agent-b", join(second, ROUTE), "export const route = 2;\n");
    ends(root, "agent-b");
    assert.match(await ok(root, "package", "wait", "--continue"), /taken over: WP3/);
    assert.match(readFileSync(join(root, ROUTE), "utf8"), /route = 2/, "landed, not thrown away");
    judge(root, "WP3");
    await ok(root, "package", "settle", "--continue");
    assert.match(git(root, "show", `HEAD:${ROUTE}`), /route = 2/);
    assert.match(git(root, "show", `HEAD:${DECOY}`), /decoy = 1/);
    assert.equal(git(root, "status", "--porcelain", "--", "packages"), "");
});
