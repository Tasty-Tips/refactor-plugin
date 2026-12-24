/**
 * What the release settled (Phase H): the operator can decline a plan as a whole and the
 * audit still closes; an audit resumed on a plugin whose rules changed says so; the project
 * config's paths that match nothing and an audit too large to plan are named; a Glob cannot
 * reach the artifact root by a wildcard; and a broken project config does not open the
 * backlog or an audit's folder to a session's tools.
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";

import { listedFor, matchesFor } from "../scripts/lib/evidence.mjs";
import { LARGE_AUDIT, rulesHash, sizeNote, unmatchedPatterns } from "../scripts/lib/inventory.mjs";
import { matchesPattern } from "../scripts/lib/paths.mjs";
import { readLog } from "../scripts/lib/readlog.mjs";
import { sealOf, stateProblems } from "../scripts/lib/state.mjs";
import {
    AUDIT_REL,
    cleanup,
    cli,
    editJson,
    editState,
    fixture,
    hook,
    verdict,
    write,
} from "./helpers/fixture.mjs";

after(cleanup);

const state = (root) => JSON.parse(readFileSync(join(root, AUDIT_REL, "state.json"), "utf8"));
const prompt = (root, typed, extra = {}) =>
    hook(
        "approval",
        { hook_event_name: "UserPromptSubmit", prompt: typed, session_id: "s1", ...extra },
        root
    );
const guard = (root, agent, rel) =>
    verdict(hook("write-guard", write(agent, join(root, rel)), root));
const ok = async (root, ...command) => {
    const result = await cli(root, ...command);
    assert.equal(result.code, 0, `${command.join(" ")}: ${result.err}`);
    return result.out;
};
const refused = async (root, command, message) => {
    const { code, err } = await cli(root, ...command);
    assert.equal(code, 1, `${command.join(" ")} should be refused`);
    assert.match(err, message);
};
const CONFIG = ".claude/refactor.config.json";

test("the operator declines a plan as a whole by a typed command: nothing is approved, and the audit closes with its findings in the backlog", async () => {
    const { root, digest } = await fixture("approval");
    const head = () => readFileSync(join(root, ".git", "HEAD"), "utf8");
    const before = head();
    // Not by an agent, not in a sentence, and not without a reason
    assert.match(
        prompt(root, "/refactor:drop plan too much", { agent_id: "a1", agent_type: "x" }).output
            .reason,
        /Only the operator decides/
    );
    assert.equal(prompt(root, "please /refactor:drop plan for me").output, null);
    assert.match(prompt(root, "/refactor:drop plan").output.reason, /nothing was decided/);
    assert.equal(state(root).declined, undefined);

    const done = prompt(root, "/refactor:drop plan Too large to review in one go ");
    assert.equal(
        done.output.systemMessage,
        "refactor: the plan of audit fixture-1 is declined as a whole. Nothing is approved and no source changes; the audit closes with its findings in the backlog."
    );
    assert.equal(state(root).declined.reason, "Too large to review in one go");
    assert.equal(state(root).stage, "approval");
    assert.match(
        prompt(root, "/refactor:drop plan again").output.reason,
        /the plan is declined already/
    );

    // A declined plan cannot be approved or put forward again
    assert.match(
        prompt(root, `/refactor:approve ${digest}`).output.reason,
        /nothing was approved\. you declined this plan/
    );
    await refused(root, ["digest"], /the operator declined this plan as a whole/);
    assert.equal(
        guard(root, "refactoring-implementer", "packages/core/src/format.mjs").decision,
        "deny"
    );

    const status = await ok(root, "status");
    assert.match(
        status,
        /^plan: declined as a whole by the operator \(Too large to review in one go\)/m
    );
    assert.match(status, /^gate: holds$/m);
    assert.match(await ok(root, "advance"), /approval → close/);
    await ok(root, "report");
    assert.match(await ok(root, "advance"), /close → closed/);
    assert.equal(head(), before, "the audit's branch is the one it was on");
    const report = readFileSync(join(root, AUDIT_REL, "report.md"), "utf8");
    assert.match(
        report,
        /The operator declined the plan as a whole at .*: Too large to review in one go\./
    );
    const backlog = JSON.parse(readFileSync(join(root, "docs/refactoring/backlog.json"), "utf8"));
    assert.ok(backlog.items.length > 0);
    assert.ok(
        backlog.items.every(
            ({ status: s }) => !["approved", "in-progress", "verified"].includes(s)
        ),
        "nothing in the backlog reads as approved"
    );
});

test("a plan is declined only while it waits: not before there is one, and not once it is approved", async () => {
    const early = await fixture("discovery");
    assert.match(
        prompt(early.root, "/refactor:drop plan not wanted").output.reason,
        /the audit is at stage discovery/
    );
    const approved = await fixture("approved");
    assert.match(
        prompt(approved.root, "/refactor:drop plan not wanted").output.reason,
        /the plan is approved \(digest [0-9a-f]{16}\): give its work packages up one by one/
    );
    assert.equal(state(approved.root).declined, undefined);

    // The state's own rules: a declined plan has no place before the gate or beside work
    const { root } = await fixture("discovery");
    editState(root, (s) => (s.declined = { reason: "not wanted", at: "2026-01-01T00:00:00Z" }));
    const { out, err } = await cli(root, "status");
    assert.match(
        out + err,
        /a declined plan is recorded at stage discovery, before there is a plan/
    );
    const working = state((await fixture("implementation")).root);
    working.declined = { reason: "not wanted", at: "2026-01-01T00:00:00Z" };
    working.workPackages = [{ id: "WP1", status: "active" }];
    working.activeWorkPackage = "WP1";
    working.seal = sealOf(working);
    assert.ok(
        stateProblems(working).includes(
            "the plan is recorded as declined, and work packages as started"
        )
    );
});

test("an audit whose documents no longer follow from the plugin's rules says that the rules changed, and what to do", async () => {
    const { root } = await fixture("discovery");
    const inventory = `${AUDIT_REL}/inventory.json`;
    assert.equal(JSON.parse(readFileSync(join(root, inventory), "utf8")).rulesHash, rulesHash());
    // Changed plugin files that derive the same documents (a comment, a message) block nothing
    editJson(root, inventory, (document) => (document.rulesHash = "0".repeat(64)));
    assert.doesNotMatch(await ok(root, "status"), /inventory rules changed/);
    // Documents that differ, under another hash: one cause, said once
    editJson(root, inventory, (document) => (document.files[0].category = "other"));
    const status = await ok(root, "status");
    assert.match(
        status,
        /the plugin's method catalogue or inventory rules changed since the inventory was taken .*: put the plugin's files back as they were when the audit started, or give the audit up/
    );
    assert.doesNotMatch(status, /a category, a size or an exclusion differs/);
    // Under the hash of the rules as they are, the same difference is somebody's edit
    editJson(root, inventory, (document) => (document.rulesHash = rulesHash()));
    assert.match(await ok(root, "status"), /a category, a size or an exclusion differs/);

    // During reconnaissance the inventory is simply written again
    const early = await fixture("repository");
    await ok(early.root, "preflight", "--id", "fixture-1");
    await ok(early.root, "advance");
    await ok(early.root, "inventory");
    editJson(early.root, inventory, (document) => {
        document.rulesHash = "0".repeat(64);
        document.files[0].category = "other";
    });
    const again = await ok(early.root, "status");
    assert.match(again, /the inventory command writes them again by the rules as they are now/);
    assert.match(again, /run: node ".*" inventory$/m);
    await ok(early.root, "inventory");
    assert.match(await ok(early.root, "status"), /^gate: holds$/m);
});

test("the inventory names config paths that match no tracked file, and an audit too large to plan", async () => {
    const { root } = await fixture("repository");
    const config = JSON.parse(readFileSync(join(root, CONFIG), "utf8"));
    assert.deepEqual(unmatchedPatterns(root, config), []);
    assert.deepEqual(
        unmatchedPatterns(root, {
            ...config,
            exclude: [
                { path: "packages/cor", reason: "typo" },
                { path: "packages/core", reason: "real" },
            ],
            include: ["vendor/**/kept.js"],
            technologies: [
                { path: "packages/serv/**", add: ["postgres"] },
                { path: "packages/server/src/*.mjs", add: ["postgres"] },
            ],
        }),
        ["exclude: packages/cor", "include: vendor/**/kept.js", "technologies: packages/serv/**"]
    );
    const typo = await fixture("repository", undefined, {
        name: "typo",
        configure: (c) => (c.technologies = [{ path: "packages/serv", add: ["postgres"] }]),
    });
    await ok(typo.root, "preflight", "--id", "fixture-1");
    await ok(typo.root, "advance");
    assert.match(
        await ok(typo.root, "inventory"),
        /^note: the project config names paths that match no tracked file .*: "technologies: packages\/serv"$/m
    );

    // An audit of more assignments than one plan holds is told so; an analysis has no plan
    const many = await fixture("repository", undefined, {
        name: "many",
        configure: (c) => (c.partition = { maxFiles: 1, maxBytes: 300000 }),
    });
    await ok(many.root, "preflight", "--id", "fixture-1");
    await ok(many.root, "advance");
    assert.match(await ok(many.root, "inventory"), /^note: this audit has \d+ assignments\./m);
    const analysis = await fixture("repository", undefined, {
        name: "many",
        configure: (c) => (c.partition = { maxFiles: 1, maxBytes: 300000 }),
    });
    await ok(analysis.root, "preflight", "--id", "fixture-1", "--method", "dead-code-analysis");
    await ok(analysis.root, "advance");
    const listed = await ok(analysis.root, "inventory");
    assert.match(
        listed,
        /^inventory: \d+ files, \d+ excluded, (?:3[1-9]|[4-9]\d|\d{3,}) assignments/m
    );
    assert.doesNotMatch(listed, /this audit has/);

    assert.equal(sizeNote(LARGE_AUDIT), null);
    assert.match(
        sizeNote(LARGE_AUDIT + 1),
        /^this audit has 31 assignments\. .* audit one application or package group at a time/
    );
    // Reconnaissance evidence lists more with the scope, never less than for a small one
    const paths = (n) => new Set(Array.from({ length: n }, (_, i) => `f${i}`));
    assert.deepEqual([listedFor(paths(10)), matchesFor(paths(10))], [200, 500]);
    assert.deepEqual([listedFor(paths(4000)), matchesFor(paths(4000))], [4000, 12000]);
});

test("in a large scope the reconnaissance evidence lists every match, not the first 500", async () => {
    const { root } = await fixture("repository");
    mkdirSync(join(root, "packages/core/src/many"), { recursive: true });
    for (let i = 0; i < 210; i += 1)
        writeFileSync(
            join(root, `packages/core/src/many/m${i}.mjs`),
            "// TODO one\n// TODO two\n// TODO three\nexport const x = 1;\n"
        );
    const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" });
    git("add", "-A");
    git("-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-qm", "many");
    await ok(root, "preflight", "--id", "fixture-1");
    await ok(root, "advance");
    await ok(root, "inventory");
    const markers = readFileSync(join(root, AUDIT_REL, "reconnaissance/markers.txt"), "utf8");
    assert.doesNotMatch(markers, /more not listed/);
    assert.ok(markers.split("\n").filter((line) => line.includes("/many/m")).length === 630);
});

test("a run of **/ in a config path is one, and matches in no time", () => {
    const deep = `${"a/".repeat(60)}x.ts`;
    const repeated = `${"**/".repeat(12)}y.ts`;
    const started = process.hrtime.bigint();
    for (let i = 0; i < 200; i += 1) assert.equal(matchesPattern(deep, repeated), false);
    assert.ok(Number(process.hrtime.bigint() - started) / 1e6 < 500, "no backtracking per **/");
    assert.equal(matchesPattern("a/b/c/x.ts", "**/**/**/x.ts"), true);
    assert.equal(matchesPattern("x.ts", "**/**/x.ts"), true);
    assert.equal(matchesPattern("a/b/x.tsx", "**/**/x.ts"), false);
    assert.equal(matchesPattern("src/a/b/x.ts", "src/**/**/b/**"), true);
});

test("a specialist's Glob does not reach the artifact root by a wildcard, a parent folder or a start folder", async () => {
    const { root } = await fixture("consolidation");
    const search = (tool_input, agent = "quality-specialist") =>
        verdict(
            hook(
                "search-guard",
                {
                    hook_event_name: "PreToolUse",
                    tool_name: "Glob",
                    tool_input,
                    ...(agent ? { agent_type: `refactor:${agent}`, agent_id: "a1" } : {}),
                },
                root
            )
        );
    for (const input of [
        { pattern: "docs/refactoring/audits/*/discoveries/*" },
        { pattern: "docs/refactoring/**" },
        { pattern: "docs/refactoring/aud*/**/*.json" },
        { pattern: "packages/../docs/refactoring/audits/*/reviews/*" },
        { pattern: "audits/*/discoveries/*", path: "docs/refactoring" },
        { pattern: "**/*.json", path: join(root, "docs/refactoring") },
        { pattern: "*/discoveries/*", path: "docs/refactoring/audits" },
        { pattern: "!docs/refactoring/audits/*/plan.json" },
        // The same folders through a brace, a class or a wildcard beside letters
        { pattern: "docs/{refactoring,x}/audits/*/discoveries/*" },
        { pattern: "{docs,x}/refactoring/audits/**" },
        { pattern: "docs/refactorin[g]/**" },
        { pattern: "docs/refactoring*/**" },
        { pattern: "d*/refactoring/audits/*/discoveries/*" },
        { pattern: "r*/audits/*/discoveries/*", path: "docs" },
    ]) {
        const { decision, reason } = search(input);
        assert.equal(decision, "deny", JSON.stringify(input));
        assert.match(reason, /^REFACTOR-INDEPENDENCE/);
    }
    for (const input of [
        { pattern: "**/*.mjs" },
        { pattern: "packages/**/*.mjs" },
        { pattern: "docs/*.md" },
        { pattern: "*.md", path: "docs" },
    ])
        assert.equal(search(input).decision, "pass", JSON.stringify(input));
    assert.equal(
        search({ pattern: "docs/refactoring/audits/*/discoveries/*" }, "refactoring-architect")
            .decision,
        "pass",
        "the architect reads every finding"
    );
    assert.equal(search({ pattern: "docs/refactoring/**" }, null).decision, "pass");

    // A Grep limited by a glob overrides the audit folder's ignore file: the glob is judged
    // like a Glob's pattern, and no search starts in the artifact root
    const grep = (tool_input) =>
        verdict(
            hook(
                "search-guard",
                {
                    hook_event_name: "PreToolUse",
                    tool_name: "Grep",
                    tool_input,
                    agent_type: "refactor:findings-reviewer",
                    agent_id: "a2",
                },
                root
            )
        );
    for (const input of [
        { pattern: "severity", glob: "docs/refactoring/audits/**" },
        { pattern: "severity", glob: "docs/{refactoring,x}/**" },
        { pattern: "severity", path: "docs/refactoring" },
        { pattern: "severity", path: "docs/refactoring/audits", glob: "**/*.json" },
    ])
        assert.equal(grep(input).decision, "deny", JSON.stringify(input));
    assert.equal(
        grep({ pattern: "docs/refactoring/audits" }).decision,
        "pass",
        "content, not a path"
    );
    assert.equal(grep({ pattern: "x", glob: "packages/**/*.mjs" }).decision, "pass");
    assert.equal(
        grep({ pattern: "packages/core", path: `${AUDIT_REL}/reconnaissance/markers.txt` })
            .decision,
        "pass"
    );
});

test("what a Grep returns from the audit folder is logged however the result names it", async () => {
    const { root } = await fixture("consolidation");
    const before = readLog(join(root, AUDIT_REL)).length;
    const found = [
        "refactoring/audits/fixture-1/discoveries/A2-domain.findings.json",
        "audits\\fixture-1\\reviews\\A1-quality.review.json",
        "lnk/audits/fixture-1/plan.json",
        "packages/core/src/format.mjs",
    ];
    hook(
        "read-log",
        {
            hook_event_name: "PostToolUse",
            tool_name: "Grep",
            tool_input: { pattern: "chunk", glob: "r*/audits/*/*/*" },
            tool_response: { mode: "files_with_matches", filenames: found },
            agent_type: "refactor:quality-specialist",
            agent_id: "a9",
        },
        root
    );
    assert.deepEqual(
        readLog(join(root, AUDIT_REL))
            .slice(before)
            .map(({ path }) => path)
            .sort(),
        [
            `${AUDIT_REL}/discoveries/A2-domain.findings.json`,
            `${AUDIT_REL}/plan.json`,
            `${AUDIT_REL}/reviews/A1-quality.review.json`,
        ]
    );
});

test("a plan declined while an old approval record is still there closes with nothing approved", async () => {
    const { root } = await fixture("approved");
    // The approval stops holding: the plan changed after it was given
    editJson(root, `${AUDIT_REL}/plan.json`, (plan) => (plan.initiatives[0].title += " (changed)"));
    assert.match(await ok(root, "status"), /approval: recorded .* but it no longer holds/);
    assert.match(
        prompt(root, "/refactor:drop plan not wanted after all").output.systemMessage,
        /is declined as a whole/
    );
    const status = await ok(root, "status");
    assert.match(status, /^approval: none$/m);
    assert.match(status, /^gate: holds$/m);
    await ok(root, "advance");
    await ok(root, "report");
    await ok(root, "advance");
    const report = readFileSync(join(root, AUDIT_REL, "report.md"), "utf8");
    assert.doesNotMatch(report, /Approved digest/);
    assert.match(report, /The operator declined the plan as a whole/);
    const backlog = JSON.parse(readFileSync(join(root, "docs/refactoring/backlog.json"), "utf8"));
    assert.deepEqual(
        backlog.items.filter(({ status: s }) =>
            ["approved", "in-progress", "verified"].includes(s)
        ),
        []
    );
});

test("a project config that is there and broken does not open the backlog or an audit's folder to the session", async () => {
    const { root } = await fixture("approval");
    writeFileSync(join(root, CONFIG), "{ nope");
    for (const rel of [
        "docs/refactoring/backlog.json",
        "docs/refactoring/backlog.md",
        `${AUDIT_REL}/plan.json`,
        `${AUDIT_REL}/discoveries/A1-quality.findings.json`,
    ]) {
        const { decision, reason } = guard(root, null, rel);
        assert.equal(decision, "deny", rel);
        assert.match(reason, /^REFACTOR-PROTECTED: \.claude\/refactor\.config\.json is invalid/);
    }
    assert.equal(guard(root, null, "packages/core/src/format.mjs").decision, "pass");
    assert.equal(guard(root, null, CONFIG).decision, "pass", "the config can be repaired");
    // A config that is valid and names another artifact root opens nothing either
    const moved = await fixture("approval");
    editJson(moved.root, CONFIG, (config) => (config.artifactRoot = "elsewhere"));
    for (const rel of ["docs/refactoring/backlog.json", `${AUDIT_REL}/plan.json`]) {
        const { decision, reason } = guard(moved.root, null, rel);
        assert.equal(decision, "deny", rel);
        assert.match(reason, /names another artifact root than this file's/);
    }
    assert.equal(guard(moved.root, null, "packages/core/backlog.md").decision, "pass");
    // A closed audit's files are the user's again, also then
    const closed = await fixture("closed");
    editJson(closed.root, CONFIG, (config) => (config.artifactRoot = "elsewhere"));
    assert.equal(guard(closed.root, null, `${AUDIT_REL}/report.md`).decision, "pass");
    assert.equal(guard(closed.root, null, "docs/refactoring/backlog.json").decision, "deny");
    // Without a project config the plugin has no business in the repository at all
    const plain = await fixture("repository");
    writeFileSync(join(plain.root, "backlog.md"), "mine\n");
    assert.equal(guard(plain.root, null, "backlog.md").decision, "pass");
});

test("the digest says how many work packages an approval sets in motion", async () => {
    const { root } = await fixture("approval");
    assert.match(
        await ok(root, "digest"),
        /^Work packages, in order \(\d+; each is implemented and verified by an agent session of its own .* Select fewer with --select <id,id>\):$/m
    );
});
