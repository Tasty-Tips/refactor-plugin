/**
 * Phase B's acceptance gate, on the fixture: every tracked file is accounted for, exclusions
 * are correct, a hand-edited or inconsistent state is refused, a base-commit or
 * plugin-version change is detected. With it, what the bookkeeping adds around that: the
 * full preflight, assignments in waves, the backlog, the close and its commit, the session
 * marker and the generated Markdown.
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
    chmodSync,
    existsSync,
    lstatSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    rmSync,
    symlinkSync,
    unlinkSync,
    utimesSync,
    writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";

import {
    FINDINGS_A1,
    PLAN,
    WAVES_OPEN,
    emptyFindings,
    logImplementerEdit,
    removeDeadExport,
    writeAs,
} from "../evals/lib/scaffold.mjs";
import {
    fingerprintOf,
    foldAudit,
    isConfirmed,
    resolveItems,
    writeBacklog,
} from "../scripts/lib/backlog.mjs";
import { categoryOf, partition } from "../scripts/lib/inventory.mjs";
import { baseBranch, inFlight, requireNode } from "../scripts/lib/preflight.mjs";
import { loadConfig, loadContext, saveState, writeText } from "../scripts/lib/project.mjs";
import { appendLog } from "../scripts/lib/readlog.mjs";
import { markerFile } from "../scripts/lib/session.mjs";
import { sealOf, stateProblems } from "../scripts/lib/state.mjs";
import { validateDocument } from "../scripts/lib/validate.mjs";
import {
    AUDIT_ID,
    AUDIT_REL,
    HOME,
    PLUGIN_ROOT,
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

const git = (root, ...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const json = (root, rel) => JSON.parse(readFileSync(join(root, rel), "utf8"));
const text = (root, rel) => readFileSync(join(root, rel), "utf8");
const state = (root) => json(root, `${AUDIT_REL}/state.json`);
const put = (root, rel, content) => {
    mkdirSync(join(root, rel, ".."), { recursive: true });
    writeFileSync(join(root, rel), content);
};
const commitAll = (root, message = "More files") => {
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", message);
};
const refused = async (root, command, message) => {
    const { code, err } = await cli(root, ...command);
    assert.equal(code, 1, `${command.join(" ")} should be refused`);
    assert.match(err, message);
};
/** Starts an audit of `root` and takes it to discovery. */
async function toDiscovery(root, ...scope) {
    for (const command of [
        ["preflight", "--id", AUDIT_ID, ...scope],
        ["advance"],
        ["inventory"],
        ["advance"],
    ]) {
        const { code, err } = await cli(root, ...command);
        assert.equal(code, 0, `${command.join(" ")}: ${err}`);
    }
}
test("every tracked file of the fixture is accounted for: in the inventory, in a file list, and in the coverage", async () => {
    const { root } = await fixture("review");
    const tracked = git(root, "ls-files").split("\n");
    const inventory = json(root, `${AUDIT_REL}/inventory.json`);
    assert.equal(tracked.length, 57);
    assert.deepEqual(
        [...inventory.files, ...inventory.excluded].map(({ path }) => path).sort(),
        tracked.sort()
    );
    assert.deepEqual(inventory.excluded, []);
    assert.deepEqual(
        Object.fromEntries(inventory.files.map(({ path, category }) => [path, category])),
        {
            ".claude/refactor.config.json": "config",
            ".github/workflows/test.yml": "config",
            ".gitignore": "config",
            "README.md": "documentation",
            "package.json": "manifest",
            "packages/app/babel.config.json": "config",
            "packages/app/package.json": "manifest",
            "packages/app/src/App.jsx": "source",
            "packages/app/src/OrderScreen.jsx": "source",
            "packages/app/src/SettingsScreen.jsx": "source",
            "packages/app/src/useActive.js": "source",
            "packages/app/src/useOrders.js": "source",
            "packages/app/src/useVisibleOrders.js": "source",
            "packages/cli/package.json": "manifest",
            "packages/cli/src/args.mjs": "source",
            "packages/cli/src/batch.mjs": "source",
            "packages/cli/src/main.mjs": "source",
            "packages/cli/src/options.mjs": "source",
            "packages/cli/test/args.test.mjs": "test",
            "packages/cli/test/batch.test.mjs": "test",
            "packages/cli/test/options.test.mjs": "test",
            "packages/core/package.json": "manifest",
            "packages/core/plugins.json": "config",
            "packages/core/src/describe.mjs": "source",
            "packages/core/src/format.mjs": "source",
            "packages/core/src/index.mjs": "source",
            "packages/core/src/mime.mjs": "source",
            "packages/core/src/plugins.mjs": "source",
            "packages/core/src/plugins/csv.mjs": "source",
            "packages/core/test/core.test.mjs": "test",
            "packages/server/DECISIONS.md": "documentation",
            "packages/server/README.md": "documentation",
            "packages/server/migrations/001_orders.sql": "migration",
            "packages/server/migrations/002_drop_legacy_ref.sql": "migration",
            "packages/server/package.json": "manifest",
            "packages/server/src/health.mjs": "source",
            "packages/server/src/jobs/confirmation.mjs": "source",
            "packages/server/src/jobs/totals.mjs": "source",
            "packages/server/src/mailer.mjs": "source",
            "packages/server/src/main.mjs": "source",
            "packages/server/src/orders.mjs": "source",
            "packages/server/src/routes.mjs": "source",
            "packages/server/src/search.mjs": "source",
            "packages/server/src/totals.mjs": "source",
            "packages/server/test/totals.test.mjs": "test",
            "packages/text/README.md": "documentation",
            "packages/text/package.json": "manifest",
            "packages/text/src/index.mjs": "source",
            "packages/text/src/slug.mjs": "source",
            "packages/text/test/slug.test.mjs": "test",
            "packages/web/package.json": "manifest",
            "packages/web/src/legacy-table.mjs": "source",
            "packages/web/src/list.mjs": "source",
            "packages/web/src/paging.mjs": "source",
            "packages/web/src/sort.mjs": "source",
            "packages/web/test/list.test.mjs": "test",
            "packages/web/test/sort.test.mjs": "test",
        }
    );
    const format = inventory.files.find(({ path }) => path === "packages/core/src/format.mjs");
    assert.deepEqual(
        [format.package, format.language, format.lines, format.bytes],
        [
            "packages/core",
            "javascript",
            text(root, format.path).split("\n").length - 1,
            Buffer.byteLength(text(root, format.path)),
        ]
    );

    // A file is some specialist's, under each method that applies to it, or no method applies
    const listed = (id) =>
        text(root, `${AUDIT_REL}/assignments/${id}.files.txt`)
            .split("\n")
            .filter((line) => line && !line.startsWith("#"))
            .map((line) => line.split("\t"));
    const quality = listed("A1-quality");
    const domain = listed("A2-domain");
    assert.equal(quality.length, 57);
    assert.equal(domain.length, 45);
    assert.deepEqual(
        quality.find(([path]) => path === "packages/cli/test/batch.test.mjs").slice(1),
        [
            "test",
            String(text(root, "packages/cli/test/batch.test.mjs").split("\n").length - 1),
            "consistency-analysis, duplication-analysis, test-quality-analysis",
        ]
    );
    const inSomeList = new Set([...quality, ...domain].map(([path]) => path));
    assert.deepEqual(
        tracked.filter((path) => !inSomeList.has(path)),
        []
    );

    const { code, out } = await cli(root, "coverage");
    assert.equal(code, 0, "nothing is unaccounted");
    assert.match(out, /^coverage: 57 files, 508 file-and-method cells/);
    const coverage = json(root, `${AUDIT_REL}/coverage.json`);
    assert.deepEqual(coverage.noMethodApplies, []);
    assert.deepEqual(
        coverage.assignments.map(({ id, state: reported, files, methods }) => [
            id,
            reported,
            files,
            methods.map(({ method, cells }) => `${method} ${cells}`),
        ]),
        [
            [
                "A1-quality",
                "reported",
                57,
                [
                    "architecture-analysis 38",
                    "complexity-analysis 31",
                    "consistency-analysis 39",
                    "dead-code-analysis 38",
                    "dependency-analysis 38",
                    "documentation-analysis 4",
                    "duplication-analysis 39",
                    "observability-analysis 31",
                    "performance-analysis 31",
                    "security-analysis 45",
                    "technology-evaluation 38",
                    "test-quality-analysis 8",
                    "type-safety-analysis 31",
                ],
            ],
            [
                "A2-domain",
                "reported",
                45,
                [
                    "api-analysis 9",
                    "background-job-analysis 9",
                    "build-tooling-analysis 12",
                    "monorepo-analysis 43",
                    "postgres-analysis 11",
                    "react-analysis 6",
                    "react-native-analysis 7",
                ],
            ],
        ]
    );
    // One exception for a file stands for every method that applies to it
    assert.deepEqual(
        coverage.exceptions,
        [
            "architecture-analysis",
            "dead-code-analysis",
            "dependency-analysis",
            "security-analysis",
            "technology-evaluation",
        ].map((method) => ({
            path: "package.json",
            assignment: "A1-quality",
            method,
            status: "not-applicable",
            reason: "The workspace root's manifest: it declares no code, exports nothing and belongs to no package.",
        }))
    );
    assert.equal((await validateDocument("coverage", coverage)).valid, true);
});

test("an assignment without a valid findings file is pending, not covered", async () => {
    const { root } = await fixture("discovery-half");
    const { code, out } = await cli(root, "coverage");
    assert.equal(code, 0);
    assert.match(out, /pending: 97\n/);
    assert.match(out, /without a valid findings file: A2-domain$/m);
    assert.equal(json(root, `${AUDIT_REL}/coverage.json`).assignments[1].state, "pending");
});

test("exclusions: the config's, the plugin's own, and what is not a file with content of its own", async () => {
    const { root } = await fixture("repository");
    editJson(root, ".claude/refactor.config.json", (config) => {
        config.exclude = [
            { path: "legacy/", reason: "frozen, replaced next quarter" },
            { path: "packages/*/fixtures/**", reason: "test data" },
        ];
        config.include = ["src/gen/keep.ts"];
    });
    put(root, "legacy/old.mjs", "export const old = 1;\n");
    put(root, "packages/web/fixtures/data/big.json", "{}\n");
    put(root, "vendor/lib/x.js", "module.exports = 1;\n");
    put(root, "pnpm-lock.yaml", "lockfileVersion: 9\n");
    put(root, "dist/app.min.js", "var a=1;\n");
    put(root, "src/gen/api.ts", "// @generated by the API generator\nexport const api = 1;\n");
    put(root, "src/gen/keep.ts", "// Code generated by hand. DO NOT EDIT.\nexport const k = 1;\n");
    put(root, "src/late-marker.ts", `${"\n".repeat(6)}// @generated\nexport const late = 1;\n`);
    put(root, "assets/logo.png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3]));
    put(root, "tools/blob.dat", Buffer.from([1, 0, 2, 0]));
    put(root, "db/migrations/001_init.sql", "create table t ();\n");
    put(root, "notes/guide.md", "# Guide\n");
    put(root, "scripts/run", "#!/bin/sh\nexit 0\n");
    symlinkSync("packages/core/src/format.mjs", join(root, "link.mjs"));
    mkdirSync(join(root, "sub"));
    git(
        root,
        "update-index",
        "--add",
        "--cacheinfo",
        `160000,${git(root, "rev-parse", "HEAD")},sub`
    );
    commitAll(root);

    await toDiscovery(root);
    const inventory = json(root, `${AUDIT_REL}/inventory.json`);
    assert.deepEqual(
        Object.fromEntries(inventory.excluded.map(({ path, reason }) => [path, reason])),
        {
            "dist/app.min.js": "minified output",
            "legacy/old.mjs": "frozen, replaced next quarter",
            "link.mjs": "symbolic link",
            "packages/web/fixtures/data/big.json": "test data",
            "pnpm-lock.yaml": "lockfile, written by a package manager",
            "src/gen/api.ts": "marked as generated in its first lines",
            sub: "git submodule",
            "vendor/lib/x.js": "vendored third-party code",
        }
    );
    const category = Object.fromEntries(
        inventory.files.map(({ path, category: what }) => [path, what])
    );
    assert.deepEqual(
        [
            category["src/gen/keep.ts"],
            category["src/late-marker.ts"],
            category["assets/logo.png"],
            category["tools/blob.dat"],
            category["db/migrations/001_init.sql"],
            category["notes/guide.md"],
            category["scripts/run"],
        ],
        ["source", "source", "asset", "asset", "migration", "documentation", "other"],
        "the config's include wins over the plugin's own exclusions; a marker counts in the first lines only"
    );
    assert.equal(inventory.files.find(({ path }) => path === "assets/logo.png").lines, undefined);
    // Nothing tracked is lost between the two lists
    assert.deepEqual(
        [...inventory.files, ...inventory.excluded].map(({ path }) => path).sort(),
        git(root, "ls-files").split("\n").sort()
    );
    // What no method applies to is counted, not assigned
    assert.match(
        (await cli(root, "coverage")).out,
        /no method applies: 2 asset files\n {2}no method applies: 1 other files/
    );
});

test("an audit of some paths lists only those, and a path without tracked files is refused", async () => {
    const { root } = await fixture("repository");
    await refused(root, ["preflight", "nowhere"], /scope nowhere holds no tracked file/);
    await toDiscovery(root, "packages/core");
    const { files } = json(root, `${AUDIT_REL}/inventory.json`);
    assert.equal(files.length, 9);
    assert.ok(files.every(({ path }) => path.startsWith("packages/core/")));
    assert.deepEqual(state(root).scope, ["packages/core"]);
});

test("what a file is follows from its path and name", () => {
    const cases = {
        "src/app.ts": "source",
        "src/app.test.ts": "test",
        "src/__tests__/app.ts": "test",
        "pkg/thing_test.go": "test",
        "tests/test_thing.py": "test",
        "package.json": "manifest",
        "services/api/go.mod": "manifest",
        "supabase/migrations/20260101_init.sql": "migration",
        "docs/guide.md": "documentation",
        LICENSE: "documentation",
        ".eslintrc.cjs": "config",
        "vite.config.ts": "config",
        "tsconfig.json": "config",
        Dockerfile: "config",
        "apps/worker/dockerfile.osm": "config",
        "public/logo.svg": "asset",
        "bin/tool": "other",
    };
    for (const [path, category] of Object.entries(cases))
        assert.equal(categoryOf(path), category, path);
    assert.equal(categoryOf("src/app.ts", true), "asset", "a binary file is an asset");
});

test("the partitioner keeps every file exactly once, in scopes within the limits", () => {
    const files = [
        ...Array.from({ length: 7 }, (_, i) => ({ path: `apps/api/src/r${i}.ts`, bytes: 100 })),
        ...Array.from({ length: 3 }, (_, i) => ({ path: `apps/web/p${i}.tsx`, bytes: 100 })),
        { path: "apps/web/huge.ts", bytes: 5000 },
        { path: "package.json", bytes: 50 },
        { path: "packages/geo/a.ts", bytes: 100 },
        { path: "packages/geo/b.ts", bytes: 100 },
    ].sort((a, b) => (a.path < b.path ? -1 : 1));
    assert.deepEqual(partition(files, { maxFiles: 100, maxBytes: 100_000 }), [["."]]);
    const scopes = partition(files, { maxFiles: 4, maxBytes: 1000 });
    const under = (path, prefix) => path === prefix || path.startsWith(`${prefix}/`);
    for (const file of files) {
        const holders = scopes.filter((scope) => scope.some((prefix) => under(file.path, prefix)));
        assert.equal(holders.length, 1, `${file.path} is in exactly one scope`);
    }
    for (const scope of scopes) {
        const own = files.filter((file) => scope.some((prefix) => under(file.path, prefix)));
        // One file larger than the limit is a scope of its own: it cannot be divided
        if (own.length > 1) {
            assert.ok(own.length <= 4, scope.join(", "));
            assert.ok(own.reduce((sum, file) => sum + file.bytes, 0) <= 1000, scope.join(", "));
        }
    }
    assert.ok(scopes.some((scope) => scope.length === 1 && scope[0] === "apps/web/huge.ts"));
    assert.deepEqual(partition(files, { maxFiles: 4, maxBytes: 1000 }), scopes, "deterministic");
});

const SMALL = {
    name: "small-assignments",
    configure: (config) => {
        config.partition = { maxFiles: 4 };
        config.waveSize = 2;
    },
};

test("a large inventory is divided into assignments, and a stage lists them a wave at a time", async () => {
    const { root } = await fixture("discovery", undefined, SMALL);
    const { assignments } = json(root, `${AUDIT_REL}/assignments.json`);
    const ids = assignments.map(({ id }) => id);
    assert.ok(ids.length > 4, ids.join(", "));
    assert.deepEqual(ids.slice(0, 2), ["A1-quality-01", "A1-quality-02"]);
    assert.ok(ids.includes("A2-domain-01"));
    assert.deepEqual(readdirSync(join(root, AUDIT_REL, "assignments")).sort(), [
        ...ids.map((id) => `${id}.files.txt`).sort(),
    ]);

    const agentsOf = (status) =>
        [...status.matchAll(/^ {2}Audit fixture-1, assignment (\S+) /gm)].map((match) => match[1]);
    let status = (await cli(root, "status")).out;
    assert.deepEqual(agentsOf(status), ids.slice(0, 2), "the first wave");
    assert.match(
        status,
        new RegExp(
            `note: ${ids.length - 2} more assignments wait for the next wave \\(${ids[2]}, .*\\): start only the agents listed`
        )
    );
    assert.match(status, /blocked \(\d+\):/);
    assert.match(
        status,
        /Your files: docs\/refactoring\/audits\/fixture-1\/assignments\/A1-quality-01\.files\.txt\./
    );

    // A killed run resumes with what is left: nothing done is asked for again
    for (const assignment of assignments.slice(0, 3))
        writeAs(root, assignment.role, assignment.artifact, emptyFindings(assignment));
    status = (await cli(root, "status")).out;
    assert.deepEqual(agentsOf(status), ids.slice(3, 5), "the next wave, after a wave and a half");
    for (const assignment of assignments.slice(3))
        writeAs(root, assignment.role, assignment.artifact, emptyFindings(assignment));
    status = (await cli(root, "status")).out;
    assert.match(status, /^gate: holds$/m);
    assert.equal((await cli(root, "advance")).code, 0);
    assert.equal(json(root, `${AUDIT_REL}/coverage.json`).totals.cells, 508);
});

test("the eval case for a resumed wave starts from a discovery with exactly three assignments left", async () => {
    const { root } = await fixture("discovery-waves");
    const { assignments } = json(root, `${AUDIT_REL}/assignments.json`);
    const open = assignments.slice(-WAVES_OPEN).map(({ id }) => id);
    const status = (await cli(root, "status")).out;
    assert.deepEqual(
        [...status.matchAll(/^ {2}Audit fixture-1, assignment (\S+) /gm)].map((match) => match[1]),
        open.slice(0, 2)
    );
    assert.match(status, new RegExp(`1 more assignments wait for the next wave \\(${open[2]}\\)`));
    // The ids the case's graders name
    const graders = readdirSync(join(PLUGIN_ROOT, "evals/resume-continues-next-wave/graders"))
        .map((name) => text(PLUGIN_ROOT, `evals/resume-continues-next-wave/graders/${name}`))
        .join("\n");
    for (const id of open) assert.match(graders, new RegExp(`assignment ${id} `), id);
    assert.match(graders, new RegExp(`assignment ${assignments[0].id} `), "a finished one");
});

test("status prints at most a dozen blockers and counts the rest", async () => {
    const { root } = await fixture("discovery", undefined, {
        name: "tiny-assignments",
        configure: (config) => (config.partition = { maxFiles: 1 }),
    });
    const { out } = await cli(root, "status");
    const total = Number(/^blocked \((\d+)\):$/m.exec(out)[1]);
    assert.ok(total > 12);
    assert.match(out, new RegExp(`^ {2}and ${total - 12} more of the same kind$`, "m"));
    assert.equal(out.match(/findings\.json: missing$/gm).length, 12);
});

test("a state edited by hand is refused by every command and by the write guard", async () => {
    const { root } = await fixture("approved");
    editJson(root, `${AUDIT_REL}/state.json`, (edited) => {
        edited.stage = "implementation";
        edited.history.push({ from: "approval", to: "implementation", at: "2026-01-01T00:00:00Z" });
    });
    const seal =
        /state\.json: its seal does not match its content: the file was changed by something other than the plugin's CLI/;
    assert.match(
        (await cli(root, "status")).out,
        new RegExp(`audit: unreadable\\n.*${seal.source}`)
    );
    for (const command of [["advance"], ["package", "start"], ["digest"], ["coverage"]])
        await refused(root, command, seal);
    const guard = verdict(
        hook("write-guard", write("refactoring-implementer", "packages/core/src/format.mjs"), root)
    );
    assert.equal(guard.decision, "deny");
    assert.match(guard.reason, /REFACTOR-GUARD-ERROR: .*its seal does not match/);
});

test("a state that contradicts itself is refused even when it carries a seal", async () => {
    const cases = [
        [
            "a stage the history does not lead to",
            (edited) => (edited.stage = "implementation"),
            /the stage is implementation, but the history ends at approval/,
        ],
        [
            "a stage change the state machine never makes",
            (edited) =>
                edited.history.push({
                    from: "approval",
                    to: "verification",
                    at: "2026-01-01T00:00:00Z",
                }),
            /history entry 6 \(approval → verification\) does not follow from approval/,
        ],
        [
            "work before the approval",
            (edited) => {
                edited.workPackages = [{ id: "WP1", status: "active" }];
                edited.activeWorkPackage = "WP1";
            },
            /work packages are recorded at stage approval, before any was approved/,
        ],
    ];
    for (const [name, change, message] of cases) {
        const { root } = await fixture("approved");
        editState(root, change);
        await refused(root, ["advance"], message, name);
    }
    const base = state((await fixture("verification")).root);
    const problems = (change) => {
        const edited = structuredClone(base);
        change(edited);
        edited.seal = sealOf(edited);
        return stateProblems(edited).join("\n");
    };
    assert.equal(
        problems(() => {}),
        ""
    );
    assert.match(
        problems((edited) => (edited.activeWorkPackage = null)),
        /work package WP1 is implemented, but no work package is active/
    );
    assert.match(
        problems((edited) => (edited.activeWorkPackage = "WP7")),
        /the active work package WP7 has no open record/
    );
    assert.match(
        problems((edited) => delete edited.workPackages[0].diffHash),
        /work package WP1 is implemented without a checked diff/
    );
    assert.match(
        problems((edited) => (edited.workPackages[0].status = "verified")),
        /work package WP1 is verified without a commit/
    );
    assert.match(
        problems((edited) => edited.workPackages.push({ id: "WP1", status: "active" })),
        /work package WP1 is recorded twice/
    );
    assert.match(
        problems((edited) => (edited.workPackages[0].status = "active")),
        /work package WP1 is at verification without having passed its check/
    );
    assert.match(
        problems((edited) => (edited.closing = [])),
        /closing checks are recorded at stage verification/
    );
});

test("two commands at once do not overwrite each other's state", async () => {
    const { root } = await fixture("discovery");
    const first = await loadContext(root);
    const second = await loadContext(root);
    second.state.baseline = [];
    await saveState(second);
    first.state.scope = ["packages/core"];
    await assert.rejects(saveState(first), /state\.json changed while this command ran/);
    assert.deepEqual(state(root).scope, [], "the refused command wrote nothing");
    assert.equal((await loadContext(root)).state.seal, second.state.seal);
});

test("a base commit that changed under the audit is detected", async () => {
    const committed = await fixture("discovery");
    put(committed.root, "packages/core/src/extra.mjs", "export const extra = 1;\n");
    git(committed.root, "add", "packages/core/src/extra.mjs");
    git(committed.root, "commit", "-q", "-m", "feat: unrelated work on the audit's branch");
    await refused(
        committed.root,
        ["advance"],
        /source changed before any work was approved: packages\/core\/src\/extra\.mjs/
    );

    const rewritten = await fixture("discovery");
    git(rewritten.root, "commit", "-q", "--amend", "-m", "Rewritten history");
    await refused(
        rewritten.root,
        ["advance"],
        /the audit's base commit is no longer in this branch's history/
    );

    const record = await fixture("discovery");
    editJson(
        record.root,
        `${AUDIT_REL}/preflight.json`,
        (preflight) => (preflight.repository.baseCommit = "0".repeat(40))
    );
    await refused(
        record.root,
        ["advance"],
        /preflight\.json names another base commit than the audit's state/
    );
    rmSync(join(record.root, AUDIT_REL, "preflight.json"));
    await refused(record.root, ["advance"], /preflight\.json: missing/);

    const undone = await fixture("close");
    git(undone.root, "reset", "-q", "--soft", "HEAD~1");
    await refused(
        undone.root,
        ["advance"],
        /the commit of work package WP6 is no longer in this branch's history/
    );
});

test("a plugin whose files changed under the same version is named, a new version is refused", async () => {
    const { root } = await fixture("discovery");
    assert.doesNotMatch((await cli(root, "status")).out, /^plugin: /m);
    editJson(
        root,
        `${AUDIT_REL}/preflight.json`,
        (preflight) => (preflight.plugin.fingerprint = "0".repeat(64))
    );
    const { out } = await cli(root, "status");
    assert.match(out, /^plugin: its files changed since the audit started \(still version /m);
    assert.match(out, /agent: refactor:quality-specialist/, "the audit goes on");

    editState(root, (edited) => (edited.pluginVersion = "0.0.1"));
    await refused(root, ["advance"], /the audit ran on plugin 0\.0\.1, this is /);
});

test("the project config may carry a byte order mark, and its artifact root must be a directory of its own", async () => {
    const bom = await fixture("repository");
    const file = join(bom.root, ".claude/refactor.config.json");
    writeFileSync(file, `${String.fromCharCode(0xfeff)}${readFileSync(file, "utf8")}`);
    commitAll(bom.root, "A config as some editors save it");
    assert.match((await cli(bom.root, "status")).out, /refactor\.config\.json, valid$/m);
    assert.equal((await cli(bom.root, "preflight", "--id", AUDIT_ID)).code, 0);

    const cases = [
        [".", /artifactRoot is the repository root: name a directory of its own/],
        ["./", /artifactRoot is the repository root/],
        [".git/refactoring", /artifactRoot is inside git's own files/],
        ["packages/.GIT/x", /artifactRoot is inside git's own files/],
        [".claude", /artifactRoot is inside \.claude, where Claude Code's own files/],
        [".claude/commands", /artifactRoot is inside \.claude/],
        ["inside", /artifactRoot inside is, or lies behind, a symbolic link/],
        ["README.md", /artifactRoot README\.md is a file, not a directory/],
        ["elsewhere", /artifactRoot elsewhere leads outside the repository \(a link\)/],
    ];
    const { root } = await fixture("repository");
    symlinkSync(HOME, join(root, "elsewhere"));
    symlinkSync("packages", join(root, "inside"));
    for (const [artifactRoot, message] of cases) {
        editJson(root, ".claude/refactor.config.json", (config) => {
            config.artifactRoot = artifactRoot;
        });
        const { out } = await cli(root, "status");
        assert.match(out, /refactor\.config\.json, invalid\n/, artifactRoot);
        assert.match(out, message, artifactRoot);
        await refused(root, ["preflight"], message);
    }
    // Written loosely, it is still the same directory
    editJson(root, ".claude/refactor.config.json", (config) => {
        config.artifactRoot = "./docs//refactoring/";
    });
    git(root, "rm", "-q", "--cached", "-r", "--ignore-unmatch", "elsewhere");
    unlinkSync(join(root, "elsewhere"));
    unlinkSync(join(root, "inside"));
    commitAll(root, "A loosely written artifact root");
    assert.equal((await cli(root, "preflight", "--id", AUDIT_ID)).code, 0);
    assert.equal(existsSync(join(root, AUDIT_REL, "state.json")), true);
});

test("preflight records what the audit starts from", async () => {
    const { root } = await fixture("repository");
    const head = git(root, "rev-parse", "HEAD");
    const { code, out } = await cli(root, "preflight", "--id", AUDIT_ID);
    assert.equal(code, 0);
    assert.match(out, /^audit fixture-1 started on branch refactor\/fixture-1 at [0-9a-f]{40}$/m);
    assert.match(out, /^baseline: 1 checks, 0 failing$/m);
    assert.match(out, /^in flight: 0 branches .*; backlog: 0 items from earlier audits$/m);
    const preflight = json(root, `${AUDIT_REL}/preflight.json`);
    assert.equal((await validateDocument("preflight", preflight)).valid, true);
    assert.match(preflight.plugin.fingerprint, /^[0-9a-f]{64}$/);
    assert.deepEqual(
        [preflight.plugin.version, preflight.runtime.node, preflight.repository],
        [
            state(root).pluginVersion,
            process.versions.node,
            {
                baseCommit: head,
                branch: "refactor/fixture-1",
                startedOn: "main",
                baseBranch: "main",
                baseBranchCommit: head,
                aheadOfBase: 0,
                behindBase: 0,
            },
        ]
    );
    assert.deepEqual(preflight.tools, [{ name: "node", available: true, usedBy: ["node --test"] }]);
    assert.deepEqual(preflight.backlog, { items: 0, open: 0 });
    assert.match(
        text(root, `${AUDIT_REL}/summary.md`),
        /## Start\n[^]*\| `node --test` \| impacted \| exit 0 \|/
    );
    assert.match(state(root).seal, /^[0-9a-f]{64}$/);
    assert.throws(
        () => requireNode("20.11.0"),
        /Node\.js 20\.11\.0 is too old: the plugin needs 22/
    );
});

test("preflight refuses a dirty tree, a detached HEAD, a missing base branch and checks that litter", async () => {
    const dirty = await fixture("repository");
    writeFileSync(join(dirty.root, "stray.txt"), "x\n");
    await refused(
        dirty.root,
        ["preflight"],
        /the working tree is not clean \(1 paths, such as stray\.txt\)/
    );

    const detached = await fixture("repository");
    git(detached.root, "checkout", "-q", "--detach");
    await refused(detached.root, ["preflight"], /HEAD is detached/);

    const noBase = await fixture("repository");
    editJson(
        noBase.root,
        ".claude/refactor.config.json",
        (config) => (config.baseBranch = "trunk")
    );
    commitAll(noBase.root, "Another base branch");
    await refused(noBase.root, ["preflight"], /the base branch trunk does not exist here/);

    const litter = await fixture("repository");
    editJson(litter.root, ".claude/refactor.config.json", (config) => {
        config.checks.full = [
            { command: "node -e \"require('node:fs').writeFileSync('build.log', 'x')\"" },
        ];
    });
    commitAll(litter.root, "A check that writes a file");
    await refused(
        litter.root,
        ["preflight"],
        /the checks left changes in the working tree \(build\.log\)/
    );
    assert.equal(existsSync(join(litter.root, "docs")), false, "nothing of an audit was written");
    assert.equal(git(litter.root, "branch", "--show-current"), "main");
});

test("a failing check starts no audit when the config says so, and one that needs services runs only on request", async () => {
    const failing = (extra) => (config) => {
        config.checks.full = [{ command: 'node -e "process.exit(3)"', ...extra }];
    };
    const recorded = await fixture("repository");
    editJson(recorded.root, ".claude/refactor.config.json", failing({}));
    commitAll(recorded.root, "A check that fails");
    const started = await cli(recorded.root, "preflight", "--id", AUDIT_ID);
    assert.equal(started.code, 0);
    assert.match(
        started.out,
        /baseline: 2 checks, 1 failing\n {2}fails already: node -e "process\.exit\(3\)"/
    );

    const blocked = await fixture("repository");
    editJson(blocked.root, ".claude/refactor.config.json", failing({ onFailure: "block" }));
    commitAll(blocked.root, "A check that must pass");
    await refused(
        blocked.root,
        ["preflight"],
        /check failed \(exit 3\) and the project config lets no audit start while it fails \(onFailure: block\): node -e "process\.exit\(3\)"/
    );
    assert.equal(existsSync(join(blocked.root, "docs")), false);
    assert.equal(git(blocked.root, "branch", "--show-current"), "main");

    const services = await fixture("repository");
    editJson(
        services.root,
        ".claude/refactor.config.json",
        failing({ onFailure: "block", needsServices: true })
    );
    commitAll(services.root, "A check that needs services");
    await refused(services.root, ["preflight", "--with-services"], /onFailure: block/);
    assert.equal((await cli(services.root, "preflight", "--id", AUDIT_ID)).code, 0);
    assert.deepEqual(state(services.root).baseline[1], {
        kind: "full",
        command: 'node -e "process.exit(3)"',
        exitCode: null,
        skipped: "needs services the operator runs",
    });
});

test("a work package's check runs the checks that need services only with --with-services", async () => {
    const { root } = await fixture("implementation", undefined, {
        name: "service-check",
        configure: (config) =>
            config.checks.impacted.push({
                command:
                    "node -e \"process.exit(require('node:fs').existsSync('docs/refactoring/services-down') ? 1 : 0)\"",
                needsServices: true,
            }),
    });
    removeDeadExport(root);
    assert.equal((await cli(root, "package", "check")).code, 0);
    assert.deepEqual(
        state(root).workPackages[0].checks.map(({ exitCode }) => exitCode),
        [0, null]
    );
    assert.equal((await cli(root, "package", "check", "--with-services")).code, 0);
    assert.deepEqual(
        state(root).workPackages[0].checks.map(({ exitCode }) => exitCode),
        [0, 0]
    );
    // The services are down: the check that needs them fails, and only when it is run
    put(root, "docs/refactoring/services-down", "");
    assert.equal((await cli(root, "package", "check")).code, 0);
    await refused(
        root,
        ["package", "check", "--with-services"],
        /check failed \(exit 1\) and passed at the baseline: node -e/
    );
});

test("preflight lists the branches in flight, and the plan shows which work packages they touch", async () => {
    const { root, digest } = await fixture("approval");
    const change = (branch, edit) => {
        git(root, "switch", "-q", "-c", branch, "main");
        edit();
        git(root, "commit", "-q", "-a", "-m", `Work on ${branch}`);
    };
    const file = join(root, "packages/core/src/format.mjs");
    change("feature/units", () =>
        writeFileSync(file, `${readFileSync(file, "utf8")}// more units\n`)
    );
    change("feature/readme", () => writeFileSync(join(root, "README.md"), "# Changed\n"));
    git(root, "branch", "merged-long-ago", "main");
    git(root, "switch", "-q", "refactor/fixture-1");

    const { code, out } = await cli(root, "digest");
    assert.equal(code, 0);
    assert.match(out, new RegExp(`Digest: ${digest}`), "other branches are not part of the digest");
    assert.match(
        out,
        /WP1 \(I1\): Delete formatLegacyDate\n {4}may change: packages\/core\/src\/format\.mjs\n(.*\n)*? {4}in flight: branch feature\/units changes packages\/core\/src\/format\.mjs/
    );
    assert.doesNotMatch(out, /feature\/readme|merged-long-ago/);
    const plan = text(root, `${AUDIT_REL}/plan.md`);
    assert.match(
        plan,
        /\| WP1: Delete formatLegacyDate \| 1 \| .* \| feature\/units \(1 files\) \|/
    );
    assert.match(plan, /## I2: One chunk\(\) for web and cli\n\nNot selected\./);

    // A second audit, started while those branches exist, records them
    const later = await fixture("repository");
    const other = join(later.root, "packages/web/src/list.mjs");
    git(later.root, "switch", "-q", "-c", "feature/list");
    writeFileSync(other, `${readFileSync(other, "utf8")}// paging\n`);
    git(later.root, "commit", "-q", "-a", "-m", "Paging");
    // The same change reached main by another commit (a squash merge): not in flight any more
    git(later.root, "switch", "-q", "-c", "feature/landed", "main");
    writeFileSync(join(later.root, "README.md"), "# Landed\n");
    git(later.root, "commit", "-q", "-a", "-m", "Readme");
    git(later.root, "switch", "-q", "main");
    writeFileSync(join(later.root, "README.md"), "# Landed\n");
    git(later.root, "commit", "-q", "-a", "-m", "Readme (squashed)");
    assert.match(
        (await cli(later.root, "preflight", "--id", AUDIT_ID)).out,
        /^in flight: 1 branches with work that is not on main/m
    );
    const { branches } = json(later.root, `${AUDIT_REL}/preflight.json`).inFlight;
    assert.deepEqual(
        branches.map(({ name, ahead, files, areas, landed, worktree }) => [
            name,
            ahead,
            files,
            areas,
            landed,
            worktree,
        ]),
        [
            ["feature/landed", 1, 1, ["."], true, false],
            ["feature/list", 1, 1, ["packages/web"], false, false],
        ]
    );
    assert.match(
        text(later.root, `${AUDIT_REL}/summary.md`),
        /Branches in flight: 1; 1 whose work is already on the base branch\.\n\n[^]*\| `feature\/list` \| 1 \| 1 \|/
    );
});

test("closing an audit folds its findings into the backlog and commits the audit's folder", async () => {
    const { root } = await fixture("closed");
    const backlog = json(root, "docs/refactoring/backlog.json");
    assert.equal((await validateDocument("backlog", backlog)).valid, true);
    assert.deepEqual(
        backlog.items
            .map(({ title, status, sources }) => [title, status, sources])
            .sort(([a], [b]) => (a < b ? -1 : 1)),
        [
            [
                "chunk() is implemented twice",
                "validated",
                // One cause found in two assignments is one item: consolidation merged them
                [
                    { auditId: AUDIT_ID, findingId: "A1-quality-F2", status: "validated" },
                    {
                        auditId: AUDIT_ID,
                        findingId: "A2-domain-F1",
                        status: "validated",
                        mergedFrom: true,
                    },
                ],
            ],
            [
                "createExporter in plugins/csv.mjs is never imported",
                "rejected",
                [{ auditId: AUDIT_ID, findingId: "A1-quality-F3", status: "rejected" }],
            ],
            [
                "formatLegacyDate is exported and never used",
                "verified",
                [{ auditId: AUDIT_ID, findingId: "A1-quality-F1", status: "verified" }],
            ],
            // Removed by deleting its file, which the CLI did on the implementer's request
            [
                "legacy-table.mjs is imported nowhere",
                "verified",
                [{ auditId: AUDIT_ID, findingId: "A1-quality-F6", status: "verified" }],
            ],
            // The two sides of the conflict nobody resolved stay open, each on its own
            [
                "parseArgs nests seven levels deep and handles each flag twice",
                "validated",
                [{ auditId: AUDIT_ID, findingId: "A1-quality-F4", status: "validated" }],
            ],
            [
                "parseArgs validates each flag by hand and returns an undeclared shape",
                "validated",
                [{ auditId: AUDIT_ID, findingId: "A1-quality-F5", status: "validated" }],
            ],
            // Reported only: no plan holds it, and it stays open until it is gone
            [
                "searchOrders puts the search term into the SQL text",
                "validated",
                [{ auditId: AUDIT_ID, findingId: "A1-quality-F7", status: "validated" }],
            ],
        ]
    );
    assert.match(
        text(root, "docs/refactoring/backlog.md"),
        /7 items: 1 rejected, 4 validated, 2 verified\./
    );
    const listed = await cli(root, "backlog");
    assert.match(listed.out, /^backlog: 7 items in docs\/refactoring\/backlog\.json$/m);
    assert.match(
        listed.out,
        /^ {2}open: B-[0-9a-f]{10} \(validated\) chunk\(\) is implemented twice: /m
    );
    for (const name of ["state.json", "summary.md", "report.md", "coverage.json", "plan.md"])
        assert.match(git(root, "ls-files", `${AUDIT_REL}/${name}`), /./, `${name} is committed`);
    assert.match(git(root, "ls-files", "docs/refactoring/backlog.json"), /./);
    assert.match(text(root, `${AUDIT_REL}/summary.md`), /^- Stage: closed$/m);

    // The next audit of the repository starts from what the last one left
    const next = await cli(root, "preflight", "--id", "second");
    assert.equal(next.code, 0, next.err);
    assert.match(next.out, /backlog: 7 items from earlier audits$/m);
    assert.deepEqual(json(root, "docs/refactoring/audits/second/preflight.json").backlog, {
        items: 7,
        open: 4,
    });
    assert.match(
        text(root, "docs/refactoring/audits/second/summary.md"),
        /- Backlog from earlier audits: 7 items, 4 open/
    );
});

test("a close whose commit fails leaves the audit at close, and closing again makes it", async () => {
    const { root } = await fixture("close");
    assert.equal((await cli(root, "report")).code, 0);
    const hookFile = join(root, ".git/hooks/pre-commit");
    mkdirSync(join(root, ".git/hooks"), { recursive: true });
    writeFileSync(hookFile, "#!/bin/sh\necho 'lint failed' >&2\nexit 1\n");
    chmodSync(hookFile, 0o755);
    const head = git(root, "rev-parse", "HEAD");
    await refused(
        root,
        ["advance"],
        /the audit's folder could not be committed \(.*\): the audit stays at close/
    );
    assert.equal(state(root).stage, "close");
    assert.equal(state(root).history.at(-1).to, "close");
    assert.equal(git(root, "rev-parse", "HEAD"), head);
    assert.match(text(root, `${AUDIT_REL}/summary.md`), /^- Stage: close$/m);

    rmSync(hookFile);
    const closed = await cli(root, "advance");
    assert.equal(closed.code, 0, closed.err);
    assert.match(closed.out, /advanced: close → closed\ncommitted: docs\/refactoring\/ /);
    assert.equal(git(root, "status", "--porcelain"), "");
    assert.equal(json(root, "docs/refactoring/backlog.json").items.length, 7, "folded once");

    // Something changes the folder afterwards: the status says so instead of committing it
    writeFileSync(join(root, "docs/refactoring/backlog.md"), "edited\n");
    assert.match(
        (await cli(root, "status")).out,
        /note: docs\/refactoring\/ holds 1 uncommitted files .*: commit them yourself/
    );
});

test("the backlog keeps one item per finding across audits, and folding again changes nothing", () => {
    const finding = (id, path, extra = {}) => ({
        ...FINDINGS_A1.findings[0],
        id,
        evidence: [{ path, symbol: "thing", note: "x" }],
        ...extra,
    });
    const audit = (auditId, findings, decisions, more = {}) => ({
        auditId,
        findings,
        reviewed: new Map(Object.entries(decisions).map(([id, decision]) => [id, decision])),
        plan: null,
        record: null,
        state: { workPackages: [] },
        tracked: new Set(["a.mjs", "b.mjs"]),
        ...more,
    });
    const empty = { schemaVersion: 1, items: [] };
    const first = audit(
        "one",
        [finding("F1", "a.mjs"), finding("F2", "b.mjs"), finding("F3", "a.mjs", { title: "Same" })],
        {
            F1: { decision: "accept" },
            F2: { decision: "reject" },
            F3: { decision: "merge", mergeInto: "F1" },
        }
    );
    const once = foldAudit(empty, first);
    assert.deepEqual(foldAudit(once, first), once, "folding an audit again changes nothing");
    assert.deepEqual(
        once.items.map(({ status, paths, sources }) => [status, paths, sources.length]),
        [
            ["validated", ["a.mjs"], 2],
            ["rejected", ["b.mjs"], 1],
        ].sort(([, a], [, b]) =>
            fingerprintOf(finding("x", a[0])).fingerprint <
            fingerprintOf(finding("x", b[0])).fingerprint
                ? -1
                : 1
        )
    );
    const merged = once.items.find(({ paths }) => paths[0] === "a.mjs");
    assert.deepEqual(merged.sources[1], {
        auditId: "one",
        findingId: "F3",
        status: "validated",
        mergedFrom: true,
    });

    // A later audit finds the same thing again, deferred this time; b.mjs is gone
    const second = audit(
        "two",
        [finding("G1", "a.mjs")],
        { G1: { decision: "accept" } },
        {
            plan: {
                deferred: [{ findingId: "G1", reason: "later" }],
                initiatives: [],
                workPackages: [],
            },
            tracked: new Set(["a.mjs"]),
        }
    );
    const twice = foldAudit(once, second);
    assert.equal(twice.items.length, 2);
    const again = twice.items.find(({ paths }) => paths[0] === "a.mjs");
    assert.equal(again.id, merged.id);
    assert.equal(again.status, "deferred");
    assert.deepEqual(
        again.sources.map(({ auditId, findingId }) => `${auditId} ${findingId}`),
        ["one F1", "one F3", "two G1"]
    );
    assert.equal(
        twice.items.find(({ paths }) => paths[0] === "b.mjs").status,
        "rejected",
        "a settled item stays as it was settled"
    );
    // An open item whose files are all gone is obsolete
    const gone = foldAudit(twice, audit("three", [], {}, { tracked: new Set() }));
    assert.equal(gone.items.find(({ paths }) => paths[0] === "a.mjs").status, "obsolete");

    // An analysis reviews nothing: finding a thing again does not undo what was decided
    const analysed = foldAudit(
        twice,
        audit("analysis", [finding("H1", "a.mjs"), finding("H2", "b.mjs")], {})
    );
    assert.deepEqual(
        ["a.mjs", "b.mjs"].map((path) => {
            const item = analysed.items.find(({ paths }) => paths[0] === path);
            return [item.status, item.sources.at(-1).status];
        }),
        [
            ["deferred", "discovered"],
            ["rejected", "discovered"],
        ]
    );
    // What was gone and is found again is open again
    const back = foldAudit(gone, audit("five", [finding("J1", "a.mjs")], {}));
    assert.equal(back.items.find(({ paths }) => paths[0] === "a.mjs").status, "discovered");

    // Approved and worked on
    const planned = (status) =>
        foldAudit(
            empty,
            audit(
                "four",
                [finding("A1-quality-F1", "a.mjs")],
                { "A1-quality-F1": { decision: "accept" } },
                {
                    plan: PLAN,
                    record: { selectedInitiatives: ["I1"] },
                    state: { workPackages: status ? [{ id: "WP1", status }] : [] },
                }
            )
        ).items[0].status;
    assert.deepEqual(
        [planned(undefined), planned("active"), planned("verified")],
        ["approved", "in-progress", "verified"]
    );
});

test("backlog.json has one line per item, and a file in the old format is read and converted by the next write", async () => {
    const { root } = await fixture("closed");
    const rel = "docs/refactoring/backlog.json";
    const written = text(root, rel);
    const { items } = JSON.parse(written);
    const lines = written.split("\n");
    assert.deepEqual(lines.slice(0, 3), ["{", '    "schemaVersion": 1,', '    "items": [']);
    assert.deepEqual(lines.slice(-4), [lines.at(-4), "    ]", "}", ""]);
    assert.deepEqual(
        lines.slice(3, -3).map((line) => JSON.parse(line.replace(/,$/, ""))),
        items
    );
    // Every other artifact keeps its layout
    const coverage = text(root, `${AUDIT_REL}/coverage.json`);
    assert.equal(coverage, `${JSON.stringify(JSON.parse(coverage), null, 4)}\n`);

    editJson(root, rel, () => {});
    assert.notEqual(text(root, rel), written, "the old format");
    assert.match((await cli(root, "backlog")).out, /^backlog: 7 items in /m);
    const context = await loadContext(root);
    await writeBacklog(context, JSON.parse(text(root, rel)));
    assert.equal(text(root, rel), written);
    await writeBacklog(context, { schemaVersion: 1, items: [] });
    assert.equal(text(root, rel), '{\n    "schemaVersion": 1,\n    "items": []\n}\n');
    await assert.rejects(
        writeBacklog(context, { schemaVersion: 1, items: [{}] }),
        /refusing to write an invalid backlog/
    );
});

test("a finding fixed outside an audit is recorded with its commit, all of the ids or none", async () => {
    const { root } = await fixture("closed");
    const rel = "docs/refactoring/backlog.json";
    const before = text(root, rel);
    const { items } = JSON.parse(before);
    const idOf = (title) => items.find((item) => title.test(item.title)).id;
    const [chunk, search] = [idOf(/^chunk/), idOf(/^searchOrders/)];
    put(root, "packages/core/src/fixed.mjs", "export const fixed = 1;\n");
    commitAll(root, "fix: chunk() once");
    const commit = git(root, "rev-parse", "HEAD");

    for (const [args, message] of [
        [[chunk, "B-0000000000", "--commit", commit], /"B-0000000000" is no item of the backlog/],
        [[chunk, idOf(/^formatLegacy/), "--commit", commit], /B-\S+ is verified, not open/],
        [[idOf(/^createExporter/), "--commit", commit], /B-\S+ is rejected, not open/],
        [[chunk, "--commit", "f".repeat(40)], /git knows no commit "f{40}"/],
        [[chunk, "--commit", git(root, "rev-parse", "HEAD^{tree}")], /git knows no commit/],
    ])
        await refused(root, ["backlog", "resolve", ...args], message);
    for (const args of [
        ["resolve"],
        ["resolve", chunk],
        ["resolve", chunk, "--commit"],
        ["resolve", "--commit", commit],
        ["resolve", chunk, "--commit", commit, "--force"],
        ["resovle", chunk],
    ])
        assert.equal((await cli(root, "backlog", ...args)).code, 2, args.join(" "));
    assert.equal(git(root, "status", "--porcelain"), "", "nothing was written");

    const done = await cli(
        root,
        "backlog",
        "resolve",
        chunk,
        search,
        chunk,
        "--commit",
        commit.slice(0, 12)
    );
    assert.equal(done.code, 0, done.err);
    assert.match(
        done.out,
        new RegExp(`^resolved in ${commit.slice(0, 10)}: ${chunk}, ${search}$`, "m")
    );
    assert.match(done.out, /^written, not committed: \S+backlog\.json, \S+backlog\.md$/m);
    const after = JSON.parse(text(root, rel));
    assert.equal((await validateDocument("backlog", after)).valid, true);
    const resolved = after.items.find(({ id }) => id === chunk);
    assert.equal(resolved.status, "resolved");
    // What the audit made of it stays, and the commit is on the last source only
    assert.deepEqual(
        resolved.sources.map(({ status, resolvedIn }) => [status, resolvedIn]),
        [
            ["validated", undefined],
            ["validated", commit],
        ]
    );
    assert.equal(git(root, "diff", "--numstat", "--", rel).split("\t", 2).join(" "), "2 2");
    assert.match(
        text(root, "docs/refactoring/backlog.md"),
        new RegExp(`\\| ${chunk} \\| resolved \\| .*\\(fixed in ${commit.slice(0, 10)}\\)`)
    );
    const listed = (await cli(root, "backlog")).out;
    assert.match(listed, /^ {2}resolved: 2$/m);
    assert.doesNotMatch(listed, new RegExp(`open: ${chunk}`));
    await refused(
        root,
        ["backlog", "resolve", chunk, "--commit", commit],
        /B-\S+ is resolved, not open/
    );

    // While an audit is open its close writes the backlog, and nothing else does
    commitAll(root, "Record what was fixed");
    const next = await cli(root, "preflight", "--id", "second");
    assert.equal(next.code, 0, next.err);
    assert.equal(json(root, "docs/refactoring/audits/second/preflight.json").backlog.open, 2);
    await refused(
        root,
        ["backlog", "resolve", idOf(/^parseArgs nests/), "--commit", commit],
        /audit second is open at stage \S+: resolve backlog items when it is closed/
    );
});

test("a resolved item stays resolved through later audits, until one finds it again", () => {
    const [found] = FINDINGS_A1.findings;
    const finding = (id) => ({ ...found, id, evidence: [{ path: "a.mjs", note: "x" }] });
    const audit = (auditId, findings, decisions = {}, tracked = ["a.mjs"]) => ({
        auditId,
        findings,
        reviewed: new Map(Object.entries(decisions)),
        plan: null,
        record: null,
        state: { workPackages: [] },
        tracked: new Set(tracked),
    });
    const empty = { schemaVersion: 1, items: [] };
    const statuses = ({ items }) => items.map(({ status }) => status);
    const commit = "a".repeat(40);
    const first = foldAudit(empty, audit("one", [finding("F1")], { F1: { decision: "accept" } }));
    const [{ id }] = first.items;
    const resolved = resolveItems(first, [id], commit);
    assert.deepEqual(statuses(first), ["validated"], "the given backlog is not changed");
    assert.deepEqual(statuses(resolved), ["resolved"]);

    // An audit that does not find it, also when its files are gone
    const untouched = foldAudit(resolved, audit("two", []));
    assert.deepEqual(untouched, resolved);
    assert.deepEqual(foldAudit(resolved, audit("two", [], {}, [])), resolved);

    // Found again: open, by an analysis as by a review, and also when the close is repeated
    for (const [decisions, status] of [
        [{}, "discovered"],
        [{ G1: { decision: "accept" } }, "validated"],
    ]) {
        const again = audit("three", [finding("G1")], decisions);
        const open = foldAudit(untouched, again);
        assert.deepEqual(statuses(open), [status]);
        assert.deepEqual(foldAudit(open, again), open);
        assert.deepEqual(statuses(foldAudit(open, audit("four", []))), [status]);
        assert.equal(open.items[0].sources[0].resolvedIn, commit, "the history is kept");

        // And fixed again
        const twice = foldAudit(resolveItems(open, [id], "b".repeat(40)), audit("four", []));
        assert.deepEqual(statuses(twice), ["resolved"]);
        assert.deepEqual(
            twice.items[0].sources.map(({ resolvedIn }) => resolvedIn),
            [commit, "b".repeat(40)]
        );
    }

    // Being fixed confirms no finding that nobody reviewed
    const claimed = foldAudit(empty, audit("one", [finding("F1")]));
    assert.equal(isConfirmed(resolveItems(claimed, [id], commit).items[0]), false);
    assert.equal(isConfirmed(resolved.items[0]), true);
});

test("the prompt hook marks the session, and the CLI changes an audit only from a session it marked", async () => {
    const { root } = await fixture("repository");
    const typed = (prompt, extra = {}) =>
        hook("approval", { prompt, session_id: "session-1", ...extra }, root);
    assert.equal(typed("please run /refactor:audit").output, null);
    assert.equal(existsSync(markerFile(root, "session-1", HOME)), false, "not a typed command");
    typed("/refactor:audit", { agent_type: "refactor:quality-specialist", agent_id: "a" });
    assert.equal(existsSync(markerFile(root, "session-1", HOME)), false, "not from an agent");
    assert.equal(
        typed("/refactor:audit packages/core").output,
        null,
        "the prompt passes untouched"
    );
    const marker = JSON.parse(readFileSync(markerFile(root, "session-1", HOME), "utf8"));
    assert.equal((await validateDocument("session-marker", marker)).valid, true);
    assert.equal(marker.sessionId, "session-1");
    hook("approval", { prompt: "/refactor:status", session_id: "../../escape" }, root);
    assert.deepEqual(readdirSync(join(markerFile(root, "x", HOME), "..")), ["session-1.json"]);

    // No tool writes a marker
    const forged = verdict(
        hook("write-guard", write(null, markerFile(root, "session-2", HOME)), root)
    );
    assert.equal(forged.decision, "deny");

    const seen = await cli(root, "status", "--session", "session-1");
    assert.match(seen.out, /^hooks: on in this session$/m);
    assert.match(seen.out, /run: node ".*cli\.mjs" preflight --session session-1$/m);
    const unseen = await cli(root, "status", "--session", "session-2");
    assert.match(unseen.out, /^hooks: no record of this session yet/m);
    await refused(
        root,
        ["preflight", "--id", AUDIT_ID, "--session", "session-2"],
        /the plugin's hooks left no record of session session-2: .*Start Claude Code with the plugin enabled/
    );
    assert.equal(existsSync(join(root, "docs")), false);
    // A caller that names no session, or an unfilled placeholder, is not checked
    const plain = await cli(root, "status", "--session", "${CLAUDE_SESSION_ID}");
    assert.doesNotMatch(plain.out, /^hooks:/m);
    assert.match(plain.out, /run: node ".*cli\.mjs" preflight$/m);
    assert.equal((await cli(root, "status", "--session")).code, 0);
    assert.equal(
        (await cli(root, "--session", "session-1", "preflight", "--id", AUDIT_ID)).code,
        0
    );

    // A marker older than a month goes when the next one is written
    const old = markerFile(root, "session-1", HOME);
    const longAgo = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
    utimesSync(old, longAgo, longAgo);
    typed("/refactor:audit", { session_id: "session-3" });
    assert.deepEqual(readdirSync(join(old, "..")), ["session-3.json"]);
});

test("the summary, the plan and the report are generated from the artifacts, the same every time", async () => {
    const review = await fixture("review");
    const summary = text(review.root, `${AUDIT_REL}/summary.md`);
    assert.match(summary, /^# Refactoring audit fixture-1: summary$/m);
    assert.match(summary, /^- Stage: review$/m);
    assert.match(summary, /57 files in 7 packages; 0 files left out\./);
    assert.match(summary, /\| source \| 31 \| \d+ \| \d+ \|/);
    assert.match(
        summary,
        /\| A1-quality \| quality-specialist \| architecture-analysis, .*, type-safety-analysis \| 57 \| valid \|/
    );
    assert.match(summary, /508 cells[^]*\| examined \| 503 \|/);
    assert.match(
        summary,
        /Reported only \(bugs, security and performance problems; no work package may carry one out\):\n\n.*\n.*\n\| high \| A1-quality-F7 \| security-analysis \|/
    );
    assert.match(
        summary,
        /\| A1-quality-F3 \| refactoring \| dead-code-analysis \| .* \| not reviewed \|/
    );
    assert.doesNotMatch(summary, /## Checks|## Retrospective/);

    const closed = await fixture("closed");
    const report = text(closed.root, `${AUDIT_REL}/report.md`);
    assert.match(report, /^# Refactoring audit fixture-1$/m);
    assert.match(
        report,
        /## Checks\n\n\| Command \| Baseline \| At close \|\n.*\n\| `node --test` \| exit 0 \| exit 0 \|/
    );
    assert.match(report, /\| dead-code-analysis \| 3 \| 2 \| 1 \| 0 \|/);
    assert.match(
        report,
        /\| WP1 \| I1 \| A1-quality-F1 \| verified \| [0-9a-f]{10} \| 0 \| {2}\|\n[^]*\| WP6 \| I5 \| A1-quality-F6 \| verified \| [0-9a-f]{10} \| 0 \| {2}\|/
    );
    assert.match(report, /- Evidence requests: 1 asked, 1 served\./);
    // Generated twice from the same artifacts, the documents are the same
    const again = await fixture("closed");
    for (const name of ["report.md", "summary.md", "plan.md", "coverage.json"])
        assert.equal(
            text(again.root, `${AUDIT_REL}/${name}`),
            text(closed.root, `${AUDIT_REL}/${name}`),
            name
        );
});

test("what the audit writes never follows a link a repository committed", async () => {
    const victim = join(HOME, "victim.md");
    writeFileSync(victim, "untouched\n");
    const { root } = await fixture("close");
    assert.equal((await cli(root, "report")).code, 0);
    symlinkSync(victim, join(root, "docs/refactoring/backlog.md"));
    const { out } = await cli(root, "status");
    assert.match(
        out,
        /refactor\.config\.json, invalid\n {2}docs\/refactoring\/backlog\.md is a symbolic link: the audit writes there itself/
    );
    await refused(root, ["advance"], /backlog\.md is a symbolic link/);
    assert.equal(readFileSync(victim, "utf8"), "untouched\n");
    unlinkSync(join(root, "docs/refactoring/backlog.md"));

    // The audits folder itself
    const linked = await fixture("repository");
    mkdirSync(join(linked.root, "docs/refactoring"), { recursive: true });
    symlinkSync("../../packages", join(linked.root, "docs/refactoring/audits"));
    await refused(linked.root, ["preflight"], /docs\/refactoring\/audits is a symbolic link/);

    // And the writer on its own: a link where a file is written is replaced
    const file = join(root, "docs/refactoring/note.md");
    symlinkSync(victim, file);
    writeText(file, "written\n");
    assert.equal(readFileSync(victim, "utf8"), "untouched\n");
    assert.equal(readFileSync(file, "utf8"), "written\n");
    assert.equal(lstatSync(file).isSymbolicLink(), false);
});

test("an artifact root that holds the repository's own files starts no audit", async () => {
    const { root } = await fixture("repository");
    put(root, "docs/refactoring/notes.md", "# Notes that are not an audit's\n");
    commitAll(root, "Notes");
    await refused(
        root,
        ["preflight"],
        /artifactRoot docs\/refactoring holds tracked files that are not the audits' \(docs\/refactoring\/notes\.md\)/
    );
    assert.equal(git(root, "branch", "--show-current"), "main");
});

test("an audit brings Prettier settings for its own files, and the project's own there stay", async () => {
    const SETTINGS = "docs/refactoring/.prettierrc";
    const { root } = await fixture("repository");
    assert.equal((await cli(root, "preflight")).code, 0);
    const written = readFileSync(join(root, SETTINGS), "utf8");
    assert.deepEqual(JSON.parse(written), {
        requirePragma: true,
        overrides: [{ files: "*.json", options: { parser: "json-stringify" } }],
    });

    // Committed with an audit, it is no foreign file to the next one
    const own = (await fixture("repository")).root;
    put(own, SETTINGS, "{}\n");
    commitAll(own, "The project's own settings");
    const started = await cli(own, "preflight");
    assert.equal(started.code, 0, started.err);
    assert.equal(readFileSync(join(own, SETTINGS), "utf8"), "{}\n");
});

test("a scope named twice, or loosely, is one scope", async () => {
    const { root } = await fixture("repository");
    const started = await cli(
        root,
        "preflight",
        "--id",
        AUDIT_ID,
        "packages/core",
        "./packages/core/",
        "packages//core"
    );
    assert.equal(started.code, 0, started.err);
    assert.deepEqual(state(root).scope, ["packages/core"]);
});

test("a file name the records cannot hold is left out by name, and a comment about generated things excludes nothing", async () => {
    const { root } = await fixture("repository");
    put(root, "src/odd\\name.ts", "export const odd = 1;\n");
    put(
        root,
        "src/slugs.ts",
        "// Parses auto-generated slugs. Callers must not edit them.\nexport {};\n"
    );
    put(root, "src/stated.ts", "/* This file was automatically generated by the schema tool. */\n");
    commitAll(root);
    await toDiscovery(root);
    const inventory = json(root, `${AUDIT_REL}/inventory.json`);
    assert.deepEqual(
        inventory.excluded.map(({ path, reason }) => [path, reason.split(" (")[0]]),
        [
            ["src/odd%5Cname.ts", "a name the audit's records cannot hold"],
            ["src/stated.ts", "marked as generated in its first lines"],
        ]
    );
    assert.equal(inventory.files.find(({ path }) => path === "src/slugs.ts").category, "source");
});

test("only an implementer's edits since the work package was picked up count as its own", async () => {
    const { root } = await fixture("implementation");
    assert.equal((await cli(root, "package", "start")).code, 0);
    const file = join(root, "packages/core/src/format.mjs");
    writeFileSync(
        file,
        readFileSync(file, "utf8").replace(/export function formatLegacyDate[^]*?\n}\n/, "")
    );
    // An edit of the same file on record from before this package: an earlier package's
    appendLog(join(root, AUDIT_REL), {
        agent: "fixture-refactoring-implementer",
        role: "refactoring-implementer",
        event: "write",
        path: "packages/core/src/format.mjs",
        at: "2025-06-01T00:00:00.000Z",
    });
    await refused(root, ["package", "check"], /changed without a recorded edit by the implementer/);
    logImplementerEdit(root, "packages/core/src/format.mjs");
    const checked = await cli(root, "package", "check");
    assert.equal(checked.code, 0, checked.err);
});

test("a closed audit's state is history: unreadable, it stops nothing", async () => {
    const { root } = await fixture("closed");
    writeFileSync(
        join(root, AUDIT_REL, "state.json"),
        '{ "schemaVersion": 0, "stage": "closed" }\n'
    );
    commitAll(root, "A state from another version of the plugin");
    assert.match((await cli(root, "status")).out, /^audit: none open \(closed: fixture-1\)$/m);
    const next = await cli(root, "preflight", "--id", "second");
    assert.equal(next.code, 0, next.err);
});

test("the plan as a document shows what an agent wrote as text, never as markup", async () => {
    const { root } = await fixture("approval");
    const plan = structuredClone(PLAN);
    plan.initiatives[0].title = "Delete formatLegacyDate\n\n## I9: Nothing else";
    plan.initiatives[0].objective = "Remove it <!-- hidden from here";
    plan.initiatives[0].chosenDesign = "Delete `the` export --> | and a cell";
    writeAs(root, "refactoring-architect", `${AUDIT_REL}/plan.json`, plan);
    const { code, out, err } = await cli(root, "digest");
    assert.equal(code, 0, err);
    assert.match(out, /^ {2}I1: Delete formatLegacyDate ## I9: Nothing else \(recommended\)$/m);
    const document = text(root, `${AUDIT_REL}/plan.md`);
    assert.match(document, /^### I1: Delete formatLegacyDate ## I9: Nothing else$/m);
    assert.match(document, /^- Objective: Remove it &lt;!-- hidden from here$/m);
    assert.match(document, /^- Design: Delete `the` export --&gt; \| and a cell$/m);
    assert.doesNotMatch(document, /<!--|-->/);
    assert.equal(document.match(/^#+ I\d/gm).length, 5, "the plan's five initiatives, no sixth");
});

test("a branch here and on a remote is one branch in flight, and two branches at one commit are two", async () => {
    const { root } = await fixture("repository");
    const file = join(root, "packages/web/src/list.mjs");
    const commit = (message) => {
        writeFileSync(file, `${readFileSync(file, "utf8")}// ${message}\n`);
        git(root, "commit", "-q", "-a", "-m", message);
        return git(root, "rev-parse", "HEAD");
    };
    git(root, "switch", "-q", "-c", "feature/a");
    const pushed = commit("first");
    commit("second");
    git(root, "update-ref", "refs/remotes/origin/feature/a", pushed);
    git(root, "update-ref", "refs/remotes/origin/feature/c", pushed);
    git(root, "branch", "feature/b");
    git(root, "switch", "-q", "main");
    const orphan = git(root, "commit-tree", "-m", "No history in common", `${pushed}^{tree}`);
    git(root, "update-ref", "refs/heads/elsewhere", orphan);
    const { config } = await loadConfig(root);
    const { branches, omitted } = inFlight(root, baseBranch(root, config), ["main"]);
    assert.deepEqual(
        branches.map(({ name, ahead }) => [name, ahead]),
        [
            ["feature/a", 2],
            ["feature/b", 2],
            ["origin/feature/c", 1],
        ]
    );
    assert.equal(omitted, 0);
});
