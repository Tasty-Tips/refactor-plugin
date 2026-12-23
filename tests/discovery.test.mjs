/**
 * Phase C on the fixture: an analysis (one method, discovery only, `/refactor:analyze`), the
 * reconnaissance evidence and the evidence requests (a fixed catalogue of git commands), what
 * the reconnaissance gate makes of records that are not the derived ones, and the scorer that
 * measures recall and false positives against what is seeded in the fixture.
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
    rmSync,
    symlinkSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { FINDINGS_A1, QUALITY_METHODS, writeAs } from "../evals/lib/scaffold.mjs";
import { loadSeeds, readAudit, score } from "../evals/lib/score.mjs";
import { RECONNAISSANCE, REQUEST_KINDS } from "../scripts/lib/evidence.mjs";
import { sealOf, stateProblems } from "../scripts/lib/state.mjs";
import {
    AUDIT_ID,
    AUDIT_REL,
    PLUGIN_ROOT,
    cleanup,
    cli,
    editJson,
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
const A1 = `${AUDIT_REL}/discoveries/A1-quality.findings.json`;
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
/** What a specialist with one method writes: the given findings, everything examined. */
const findingsOf = (method, findings = []) => ({
    schemaVersion: 1,
    auditId: AUDIT_ID,
    assignmentId: "A1-quality",
    status: "complete",
    positivePatterns: [],
    findings,
    coverage: [{ method, paths: ["."], status: "examined" }],
    exceptions: [],
    evidenceRequests: [],
});

test("an analysis applies one method, ends after discovery and changes nothing but its own folder", async () => {
    const { root } = await fixture("repository");
    const base = git(root, "rev-parse", "HEAD");
    await refused(
        root,
        ["preflight", "--method", "nothing"],
        /"nothing" is no method of the plugin \(known: architecture-analysis, .*react-native-analysis\)/
    );
    await refused(root, ["preflight", "--method"], /--method names no method/);
    await refused(
        root,
        ["preflight", "--method", "dead-code-analysis", "../elsewhere"],
        /scope \.\.\/elsewhere holds no tracked file/
    );
    assert.match(
        await ok(
            root,
            "preflight",
            "--id",
            AUDIT_ID,
            "--method",
            "dead-code-analysis",
            "packages/core"
        ),
        /^analysis \(dead-code-analysis\) fixture-1 started on branch refactor\/fixture-1 /
    );
    assert.deepEqual(state(root).analysis, { method: "dead-code-analysis" });
    assert.deepEqual(state(root).baseline, [], "no check is run: nothing will change");
    assert.match(
        await ok(root, "status"),
        /^analysis: dead-code-analysis on packages\/core \(discovery only/m
    );

    // One thing at a time: the same analysis is continued, another is not started over it
    assert.match(
        await ok(root, "preflight", "--method", "dead-code-analysis"),
        /analysis \(dead-code-analysis\) fixture-1 is already open at stage preflight: continue it/
    );
    await refused(
        root,
        ["preflight", "--method", "duplication-analysis"],
        /analysis \(dead-code-analysis\) fixture-1 is already open at stage preflight: finish it first/
    );
    await refused(
        root,
        ["preflight", "--method", "dead-code-analysis", "packages/web"],
        /is already open at stage preflight on packages\/core, not on packages\/web: finish it first/
    );
    await ok(root, "preflight", "--method", "dead-code-analysis", "./packages/core/");

    await ok(root, "advance");
    assert.match(
        await ok(root, "inventory"),
        /^inventory: 9 files, 0 excluded, 1 assignments \(A1-quality\)$/m
    );
    const { assignments } = json(root, `${AUDIT_REL}/assignments.json`);
    assert.deepEqual(
        assignments.map(({ id, methods }) => [id, methods]),
        [["A1-quality", ["dead-code-analysis"]]]
    );
    const listed = text(root, `${AUDIT_REL}/assignments/A1-quality.files.txt`)
        .split("\n")
        .filter((line) => line && !line.startsWith("#"));
    assert.equal(listed.length, 7, "core's six source files and its manifest");
    assert.ok(listed.every((line) => line.endsWith("\tdead-code-analysis")));
    await ok(root, "advance");

    const status = await ok(root, "status");
    assert.match(status, /agent: refactor:quality-specialist/);
    assert.doesNotMatch(status, /agent: refactor:domain-specialist/);
    assert.match(status, /methods\/dead-code-analysis\.md$/m);
    assert.doesNotMatch(status, /duplication-analysis/);
    // The guards know the analysis' one assignment like an audit's
    assert.equal(
        verdict(hook("write-guard", write("quality-specialist", join(root, A1)), root)).decision,
        "allow"
    );
    assert.equal(
        verdict(
            hook(
                "write-guard",
                write("quality-specialist", join(root, "packages/core/src/format.mjs")),
                root
            )
        ).decision,
        "deny"
    );

    const [finding] = FINDINGS_A1.findings;
    writeAs(root, "quality-specialist", A1, findingsOf("dead-code-analysis", [finding]), [
        "packages/core/src/format.mjs",
    ]);
    assert.match(await ok(root, "status"), /^gate: holds$/m);
    assert.match(await ok(root, "advance"), /advanced: discovery → close/);
    assert.equal(json(root, `${AUDIT_REL}/coverage.json`).totals.cells, 7);
    assert.ok(!existsSync(join(root, AUDIT_REL, "reviews")), "nothing is reviewed");

    // Nothing is approved in an analysis, so no source may change, to the very end
    appendFileSync(join(root, "packages/core/src/format.mjs"), "// changed\n");
    await refused(
        root,
        ["advance"],
        /source changed during the analysis, which changes nothing: packages\/core\/src\/format\.mjs/
    );
    git(root, "checkout", "--", "packages/core/src/format.mjs");

    await refused(root, ["advance"], /the report is missing/);
    assert.match(await ok(root, "status"), /run: node ".*cli\.mjs" report$/m);
    await ok(root, "report");
    const report = text(root, `${AUDIT_REL}/report.md`);
    assert.match(report, /An analysis with one method, `dead-code-analysis`: discovery only/);
    assert.match(
        report,
        /\| A1-quality-F1 \| refactoring \| dead-code-analysis \| .* \| packages\/core\/src\/format\.mjs \| not reviewed \|/
    );
    assert.match(
        await ok(root, "advance"),
        /advanced: close → closed\ncommitted: docs\/refactoring\//
    );

    assert.deepEqual(
        state(root).history.map(({ to }) => to),
        ["reconnaissance", "discovery", "close", "closed"]
    );
    assert.equal(git(root, "status", "--porcelain"), "", "the tree is clean");
    assert.equal(git(root, "log", "-1", "--format=%s"), "refactor: close audit fixture-1");
    assert.ok(
        git(root, "diff", "--name-only", base, "HEAD")
            .split("\n")
            .every((path) => path.startsWith("docs/refactoring/")),
        "the one commit holds the analysis' folder and the backlog"
    );
    assert.deepEqual(
        json(root, "docs/refactoring/backlog.json").items.map(({ title, status }) => [
            title,
            status,
        ]),
        [["formatLegacyDate is exported and never used", "discovered"]]
    );
    assert.match(await ok(root, "status"), /^audit: none open \(closed: fixture-1\)$/m);
});

test("only an analysis ends after discovery, and an analysis never goes on to a review", async () => {
    const audit = state((await fixture("review")).root);
    const resealed = (document) => ({ ...document, seal: sealOf(document) });
    assert.deepEqual(stateProblems(audit), []);
    assert.match(
        stateProblems(resealed({ ...audit, analysis: { method: "dead-code-analysis" } })).join(
            "\n"
        ),
        /the history of an analysis goes on to the review/
    );
    const skipped = {
        ...audit,
        stage: "close",
        history: [...audit.history.slice(0, 2), { from: "discovery", to: "close", at: "x" }],
    };
    assert.match(
        stateProblems(resealed(skipped)).join("\n"),
        /goes from discovery to the close, which only an analysis does/
    );
    assert.deepEqual(
        stateProblems(resealed({ ...skipped, analysis: { method: "dead-code-analysis" } })),
        []
    );
});

test("an analysis whose method applies to nothing in the scope is refused before anything is created", async () => {
    const { root } = await fixture("repository");
    for (const [method, scope, files] of [
        ["test-quality-analysis", "packages/core/src", 6],
        ["react-analysis", "packages/text", 5],
    ]) {
        await refused(
            root,
            ["preflight", "--id", AUDIT_ID, "--method", method, scope],
            new RegExp(
                `${method} does not apply to any of the ${files} files in scope: there is nothing to audit`
            )
        );
        assert.equal(existsSync(join(root, "docs")), false);
        assert.equal(git(root, "branch", "--show-current"), "main");
    }
});

test("a sweep over the repository is no coupling, and a renamed file is not its own partner", async () => {
    const { root } = await fixture("repository");
    const commit = (message) => {
        git(root, "add", "-A");
        git(root, "commit", "-q", "-m", message);
    };
    // Two commits of 33 files each, two of them in the scope that will be looked at
    mkdirSync(join(root, "extra"));
    for (const round of ["one", "two"]) {
        for (let n = 0; n < 31; n += 1)
            writeFileSync(join(root, "extra", `file-${n}.mjs`), `export default "${round}";\n`);
        appendFileSync(join(root, "packages/text/src/slug.mjs"), `// ${round}\n`);
        appendFileSync(join(root, "packages/text/src/index.mjs"), `// ${round}\n`);
        commit(`Sweep ${round}`);
    }
    git(root, "mv", "packages/text/src/slug.mjs", "packages/text/src/slugify.mjs");
    commit("Rename");
    await ok(root, "preflight", "--id", AUDIT_ID, "packages/text");
    await ok(root, "advance");
    await ok(root, "inventory");
    assert.match(
        text(root, `${AUDIT_REL}/reconnaissance/co-change.txt`),
        /\n\(no two files changed together more than once\)\n$/
    );
    await ok(root, "advance");
    const findings = findingsOf("dead-code-analysis");
    findings.status = "needs-evidence";
    findings.evidenceRequests = [
        { id: "E1", kind: "co-change", path: "packages/text/src/slugify.mjs", reason: "x" },
    ];
    writeAs(root, "quality-specialist", A1, findings);
    await ok(root, "evidence");
    assert.match(
        text(root, `${AUDIT_REL}/evidence/A1-quality/E1.txt`),
        /\n4 commits changed packages\/text\/src\/slugify\.mjs\. .*\n\(no other file\)\n$/
    );
});

test("an open audit with a symbolic link in its folder is refused before anything is written through it", async () => {
    const root = await withHistory();
    const elsewhere = mkdtempSync(join(tmpdir(), "refactor-elsewhere-"));
    try {
        symlinkSync(elsewhere, join(root, AUDIT_REL, "reconnaissance"));
        await refused(
            root,
            ["inventory"],
            /audits\/fixture-1\/reconnaissance is a symbolic link: an audit's folder holds none/
        );
        assert.deepEqual(readdirSync(elsewhere), [], "nothing was written where the link leads");
    } finally {
        rmSync(elsewhere, { recursive: true, force: true });
    }
});

test("the methods command lists the catalogue", async () => {
    const { root } = await fixture("repository");
    const out = await ok(root, "methods");
    assert.match(out, /^methods: 20$/m);
    for (const method of QUALITY_METHODS)
        assert.match(out, new RegExp(`^  ${method} \\(quality; applies to `, "m"));
    assert.match(
        out,
        /^ {2}monorepo-analysis \(domain; applies to source, manifest, config files\)$/m
    );
});

/** The fixture with a history worth reading: two more commits, markers and a suppression. */
async function withHistory() {
    const { root } = await fixture("repository");
    // What a user's git config adds to git's output must not reach the evidence
    for (const [key, value] of [
        ["color.ui", "always"],
        ["log.showSignature", "true"],
        ["grep.column", "true"],
    ])
        git(root, "config", key, value);
    const commit = (message) => {
        git(root, "add", "-A");
        git(root, "commit", "-q", "-m", message);
    };
    appendFileSync(join(root, "packages/web/src/list.mjs"), "// TODO: one chunk for web and cli\n");
    appendFileSync(
        join(root, "packages/cli/src/batch.mjs"),
        `// FIXME ${"long ".repeat(80)}\u0007end\n`
    );
    appendFileSync(
        join(root, "packages/cli/src/main.mjs"),
        "// eslint-disable-next-line no-console\nconsole.log(documents.length);\n"
    );
    mkdirSync(join(root, "vendor"));
    writeFileSync(join(root, "vendor/lib.js"), "// TODO: not ours\n// eslint-disable\n");
    commit("Second");
    appendFileSync(join(root, "packages/web/src/list.mjs"), "// and again\n");
    appendFileSync(join(root, "packages/cli/src/batch.mjs"), "// and again\n");
    commit("Third");
    await ok(root, "preflight", "--id", AUDIT_ID);
    await ok(root, "advance");
    return root;
}

test("reconnaissance evidence comes from git alone, covers the inventory's files and is part of the gate", async () => {
    const root = await withHistory();
    const out = await ok(root, "inventory");
    const file = (name) => text(root, `${AUDIT_REL}/reconnaissance/${name}.txt`);
    assert.deepEqual(RECONNAISSANCE, ["change-frequency", "co-change", "markers", "suppressions"]);
    for (const name of RECONNAISSANCE) {
        assert.match(out, new RegExp(`reconnaissance/${name}\\.txt`));
        assert.match(file(name), new RegExp(`^# ${name} of audit fixture-1, at [0-9a-f]{40}\n# `));
    }
    // Most changed first; a file that is left out of the inventory is left out here too
    assert.match(
        file("change-frequency"),
        /\n3\tpackages\/cli\/src\/batch\.mjs\n3\tpackages\/web\/src\/list\.mjs\n2\tpackages\/cli\/src\/main\.mjs\n1\t/
    );
    assert.doesNotMatch(file("change-frequency"), /vendor/);
    // The first commit holds every file and says nothing about which belong together
    assert.equal(
        file("co-change").split("\n").slice(2).join("\n"),
        "2\tpackages/cli/src/batch.mjs\tpackages/web/src/list.mjs\n"
    );
    const markers = file("markers").split("\n").slice(2, -1);
    assert.equal(markers.length, 3);
    assert.match(markers[0], /^packages\/cli\/src\/batch\.mjs:\d+: \/\/ FIXME long /);
    assert.ok(markers[0].length < 220, "a long line is cut");
    assert.doesNotMatch(markers[0], /\p{Cc}/u, "what is quoted holds no control character");
    // The fixture's own marker, in the file a work package deletes
    assert.equal(
        markers[1],
        "packages/web/src/legacy-table.mjs:1: // TODO remove with the old admin screen"
    );
    assert.match(
        markers[2],
        /^packages\/web\/src\/list\.mjs:\d+: \/\/ TODO: one chunk for web and cli$/
    );
    assert.match(
        file("suppressions"),
        /\npackages\/cli\/src\/main\.mjs:\d+: \/\/ eslint-disable-next-line no-console\n$/
    );

    rmSync(join(root, AUDIT_REL, "reconnaissance/markers.txt"));
    await refused(
        root,
        ["advance"],
        /reconnaissance evidence is missing: .*reconnaissance\/markers\.txt/
    );
    assert.match(await ok(root, "status"), /run: node ".*cli\.mjs" inventory$/m);
    await ok(root, "inventory");
    await ok(root, "advance");
    const status = await ok(root, "status");
    for (const name of RECONNAISSANCE) {
        assert.match(
            status,
            new RegExp(`Shared evidence .*${name} in ${AUDIT_REL}/reconnaissance/${name}\\.txt`)
        );
    }
    assert.match(status, /Conventions this repository states, .*: README\.md/);
});

test("a specialist can ask which files change together with one file", async () => {
    const root = await withHistory();
    await ok(root, "inventory");
    await ok(root, "advance");
    assert.deepEqual(REQUEST_KINDS, ["file-history", "symbol-history", "co-change"]);
    const findings = structuredClone(FINDINGS_A1);
    findings.status = "needs-evidence";
    findings.evidenceRequests = [
        {
            id: "E1",
            kind: "co-change",
            path: "packages/web/src/list.mjs",
            reason: "line one\nline two",
        },
        { id: "E2", kind: "co-change", symbol: "chunk", reason: "x" },
    ];
    writeAs(root, "quality-specialist", A1, findings);
    const out = await ok(root, "evidence");
    assert.match(out, /refused: .*evidence request E2: a co-change request names a path/);
    const answer = text(root, `${AUDIT_REL}/evidence/A1-quality/E1.txt`);
    assert.match(answer, /^reason: line one line two$/m, "a reason is one line of the record");
    assert.match(
        answer,
        /^command: git log -z --format=%x01%H --name-only -n 100 --follow -- packages\/web\/src\/list\.mjs$/m
    );
    assert.match(
        answer,
        /\n3 commits changed packages\/web\/src\/list\.mjs\. .*\n2\tpackages\/cli\/src\/batch\.mjs\n1\tpackages\/cli\/src\/main\.mjs\n1\tvendor\/lib\.js\n$/
    );
});

test("the reconnaissance gate refuses an inventory or assignments that are not this audit's, or not git's", async () => {
    const { root } = await fixture("repository");
    await ok(root, "preflight", "--id", AUDIT_ID);
    await ok(root, "advance");
    await ok(root, "inventory");
    const tampered = async (name, change, message) => {
        editJson(root, `${AUDIT_REL}/${name}`, change);
        await refused(root, ["advance"], message);
        await ok(root, "inventory");
    };
    await tampered(
        "inventory.json",
        (inventory) =>
            inventory.files.push({
                path: "packages/ghost.mjs",
                package: ".",
                bytes: 1,
                category: "source",
                language: "javascript",
                lines: 1,
            }),
        /the inventory lists files git does not: packages\/ghost\.mjs/
    );
    for (const name of ["inventory.json", "assignments.json"]) {
        await tampered(
            name,
            (document) => (document.auditId = "another"),
            new RegExp(`${name.replace(".", "\\.")} belongs to another audit`)
        );
        await tampered(
            name,
            (document) => (document.baseCommit = "0".repeat(40)),
            new RegExp(`${name.replace(".", "\\.")} was taken at another commit`)
        );
    }
    assert.match(await ok(root, "status"), /^gate: holds$/m);
});

test("the scorer counts seeded positives found, seeded negatives reported and findings in a clean scope", async () => {
    const seeds = loadSeeds();
    // The canned findings: the dead export, the dead file, the copied chunk and the seeded
    // false positive
    const canned = score(seeds, FINDINGS_A1.findings, [
        "dead-code-analysis",
        "duplication-analysis",
    ]);
    assert.deepEqual(canned.methods["dead-code-analysis"], {
        found: ["unused-export", "unused-file"],
        missed: [],
        reported: ["loaded-by-name"],
        inCleanScope: [],
        other: [],
    });
    assert.deepEqual(canned.methods["duplication-analysis"].found, ["copied-chunk"]);
    assert.deepEqual(
        [canned.positives, canned.found, canned.negatives, canned.falsePositives],
        [3, 3, 2, 1]
    );

    const finding = (id, path, title = "x") => ({
        id,
        method: "complexity-analysis",
        title,
        evidence: [{ path }],
    });
    const made = score(
        seeds,
        [
            finding("clean", "packages/text/src/slug.mjs"),
            finding("unseeded", "packages/web/src/list.mjs"),
            finding("negative", "packages/core/src/mime.mjs"),
        ],
        ["complexity-analysis"]
    );
    assert.deepEqual(made.methods["complexity-analysis"], {
        found: [],
        missed: ["nested-argument-parser"],
        reported: ["flat-lookup"],
        inCleanScope: ["clean"],
        other: ["unseeded"],
    });
    assert.equal(made.falsePositives, 2);

    // A finding counts once: a seeded negative in a clean scope is one false positive, and
    // a finding that reports a positive may cite the negative as the exception it is
    const once = score(
        seeds,
        [
            {
                id: "untyped",
                method: "type-safety-analysis",
                title: "slugify has no type annotations",
                evidence: [{ path: "packages/text/src/slug.mjs" }],
            },
            {
                id: "sort",
                method: "consistency-analysis",
                title: "sortFiles returns null where the convention is to throw",
                evidence: [
                    { path: "packages/web/src/sort.mjs" },
                    { path: "packages/core/src/mime.mjs" },
                ],
            },
        ],
        ["type-safety-analysis", "consistency-analysis"]
    );
    assert.deepEqual(once.methods["type-safety-analysis"].reported, ["untyped-by-convention"]);
    assert.deepEqual(once.methods["type-safety-analysis"].inCleanScope, []);
    assert.deepEqual(once.methods["consistency-analysis"].found, ["failure-as-return-value"]);
    assert.deepEqual(once.methods["consistency-analysis"].reported, []);
    assert.equal(once.falsePositives, 1);
    // A seed outside the files that were looked at is not counted as missed
    const scoped = score(
        seeds,
        [],
        ["complexity-analysis"],
        new Set(["packages/text/src/slug.mjs"])
    );
    assert.deepEqual([scoped.positives, scoped.methods["complexity-analysis"].missed], [0, []]);
    // In a scope with nothing to find, a finding is a false positive wherever its evidence is
    const invented = score(
        seeds,
        [
            {
                id: "X1",
                method: "architecture-analysis",
                evidence: [{ path: "packages/web/src/list.mjs" }],
            },
        ],
        ["architecture-analysis"],
        new Set(["packages/text/src/slug.mjs"])
    );
    assert.deepEqual(invented.methods["architecture-analysis"].inCleanScope, ["X1"]);
    assert.equal(invented.falsePositives, 1);

    const { root } = await fixture("review");
    const audit = readAudit(join(root, AUDIT_REL));
    assert.equal(audit.findings.length, 8);
    assert.equal(audit.methods.length, 20);
});

test("every quality method has a seeded positive and a seeded negative in the fixture, at paths that exist", () => {
    const seeds = loadSeeds();
    const fixtureDir = join(PLUGIN_ROOT, "evals/fixtures/mini-monorepo");
    for (const method of QUALITY_METHODS) {
        const seeded = seeds.methods[method];
        assert.ok(seeded?.positives.length > 0, `${method}: a seeded positive`);
        assert.ok(seeded?.negatives.length > 0, `${method}: a seeded negative`);
    }
    for (const [method, { positives, negatives }] of Object.entries(seeds.methods)) {
        for (const seed of [...positives, ...negatives]) {
            for (const path of seed.paths)
                assert.ok(existsSync(join(fixtureDir, path)), `${method} ${seed.id}: ${path}`);
            assert.doesNotThrow(() => new RegExp(seed.pattern, "i"));
        }
    }
    for (const scope of seeds.cleanScopes) assert.ok(existsSync(join(fixtureDir, scope)), scope);
});
