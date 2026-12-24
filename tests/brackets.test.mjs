/**
 * Brackets in file names (`[id].tsx`, as file-based routers use them) are plain characters
 * everywhere: in git commands, in the guards and in file requests. Read as a pattern,
 * `[id].tsx` is the name of its neighbour `i.tsx`, so every case here has that neighbour.
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";

import { logImplementerEdit, writeAs } from "../evals/lib/scaffold.mjs";
import { criteriaOutsidePaths } from "../scripts/lib/delegation.mjs";
import {
    changedPaths,
    commitPaths,
    diffNames,
    headCommit,
    isIgnored,
    restorePaths,
    sameAt,
    unstage,
    workingDiff,
} from "../scripts/lib/git.mjs";
import { matchesPattern, underPath } from "../scripts/lib/paths.mjs";
import { loadContext } from "../scripts/lib/project.mjs";
import { readLog } from "../scripts/lib/readlog.mjs";
import { applyRequest } from "../scripts/lib/requests.mjs";
import {
    AUDIT_ID,
    AUDIT_REL,
    cleanup,
    cli,
    fixture,
    hook,
    verdict,
    write,
} from "./helpers/fixture.mjs";

after(cleanup);

const ROUTE = "app/post/[id].tsx";
const DECOY = "app/post/i.tsx";
const FOLDER = "app/[id]";
const git = (root, ...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const text = (root, path) => readFileSync(join(root, path), "utf8");
function put(root, path, content) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
}

/** The fixture repository with a route, its neighbour and a folder of each kind, committed. */
async function routes() {
    const { root } = await fixture("repository");
    for (const path of [ROUTE, DECOY, `${FOLDER}/page.tsx`, "app/i/page.tsx"])
        put(root, path, "old\n");
    git(root, "add", "-A");
    git(root, "commit", "-qm", "routes");
    return root;
}

test("a commit of a bracketed path takes that file and not the one it matches as a pattern", async () => {
    const root = await routes();
    const before = headCommit(root);
    const all = [ROUTE, DECOY, `${FOLDER}/page.tsx`, "app/i/page.tsx"];
    for (const path of all) put(root, path, "new\n");
    const commit = commitPaths(root, [ROUTE, FOLDER], "routes only");
    assert.deepEqual(diffNames(root, before, commit).sort(), [ROUTE, `${FOLDER}/page.tsx`].sort());
    assert.deepEqual(changedPaths(root).sort(), [DECOY, "app/i/page.tsx"].sort());
    assert.equal(sameAt(root, before, commit, [DECOY]), true);
    assert.equal(sameAt(root, before, commit, [ROUTE]), false);
});

test("a diff, an unstage and a restore of a bracketed path leave its neighbour alone", async () => {
    const root = await routes();
    const created = "app/post/[slug].tsx";
    put(root, ROUTE, "route\n");
    put(root, DECOY, "decoy\n");
    put(root, created, "created\n");
    put(root, "app/post/s.tsx", "neighbour\n");
    const diff = workingDiff(root, [ROUTE, created]);
    assert.match(diff, /\+route/);
    assert.match(diff, /untracked: app\/post\/\[slug\]\.tsx/);
    assert.match(diff, /\+created/);
    assert.doesNotMatch(diff, /decoy|neighbour/);
    git(root, "add", "-A");
    unstage(root, [ROUTE, created]);
    assert.deepEqual(git(root, "diff", "--cached", "--name-only").split("\n").sort(), [
        DECOY,
        "app/post/s.tsx",
    ]);
    git(root, "reset", "-q");
    assert.deepEqual(restorePaths(root, [ROUTE, created]).sort(), [ROUTE, created].sort());
    assert.equal(text(root, ROUTE), "old\n");
    assert.equal(existsSync(join(root, created)), false);
    assert.equal(text(root, DECOY), "decoy\n");
    assert.equal(text(root, "app/post/s.tsx"), "neighbour\n");
});

test("an ignored file with brackets is ignored, also when its neighbour is tracked", async () => {
    const root = await routes();
    put(root, ".gitignore", "\\[key\\].tsx\n");
    put(root, "app/post/k.tsx", "tracked\n");
    git(root, "add", "-A");
    git(root, "commit", "-qm", "ignore");
    assert.equal(isIgnored(root, "app/post/[key].tsx"), true);
    assert.equal(isIgnored(root, ROUTE), false);
    assert.equal(isIgnored(root, "app/post/[new].tsx"), false);
    // A tracked file is never ignored, whatever the rules say
    put(root, "app/post/[key].tsx", "forced\n");
    git(root, "add", "-f", "--", ":(literal)app/post/[key].tsx");
    assert.equal(isIgnored(root, "app/post/[key].tsx"), false);
});

test("an exclusion and a work package path with brackets cover that name only", () => {
    assert.equal(matchesPattern(ROUTE, ROUTE), true);
    assert.equal(matchesPattern(DECOY, ROUTE), false);
    assert.equal(matchesPattern("app/[id]/a/b.tsx", "app/[id]/**"), true);
    assert.equal(matchesPattern("app/i/a/b.tsx", "app/[id]/**"), false);
    assert.equal(underPath("app/[id]/page.tsx", FOLDER), true);
    assert.equal(underPath("app/i/page.tsx", FOLDER), false);
});

test("a criterion that names a bracketed file outside the paths is found", () => {
    const plan = (paths) => ({
        workPackages: [{ id: "WP1", paths, acceptanceCriteria: [`${ROUTE} has one loader`] }],
    });
    const tracked = [ROUTE, DECOY];
    assert.deepEqual(criteriaOutsidePaths(plan([DECOY]), tracked), [{ id: "WP1", path: ROUTE }]);
    assert.deepEqual(criteriaOutsidePaths(plan([ROUTE]), tracked), []);
});

test("a file request moves and deletes bracketed files", async () => {
    const { root } = await fixture("second-package");
    assert.equal((await cli(root, "package", "start")).code, 0);
    const context = await loadContext(root);
    const wide = { id: "WP6", paths: ["packages/web/src"] };
    const [from, to] = ["[id].mjs", "[postId].mjs"].map((name) => `packages/web/src/${name}`);
    const decoy = "packages/web/src/i.mjs";
    for (const path of [from, decoy]) {
        put(root, path, "export {};\n");
        logImplementerEdit(root, path);
    }
    const request = (operations) =>
        writeAs(root, "refactoring-implementer", `${AUDIT_REL}/requests/WP6.files.json`, {
            schemaVersion: 1,
            auditId: AUDIT_ID,
            workPackageId: "WP6",
            operations,
        });
    const apply = () => applyRequest(context, wide, {}, readLog(context.audit.dir));
    request([{ op: "move", path: from, to }]);
    assert.deepEqual(await apply(), [`moved ${from} to ${to}`]);
    request([{ op: "delete", path: to }]);
    assert.deepEqual(await apply(), [`deleted ${to}`]);
    assert.equal(existsSync(join(root, from)) || existsSync(join(root, to)), false);
    assert.equal(existsSync(join(root, decoy)), true);
});

test("the hooks take brackets in a target literally", async () => {
    const { root } = await fixture("implementation");
    const guard = (path) =>
        verdict(hook("write-guard", write("refactoring-implementer", join(root, path)), root));
    // `[f]ormat.mjs` as a pattern is the approved file
    assert.equal(guard("packages/core/src/format.mjs").decision, "pass");
    assert.equal(guard("packages/core/src/[f]ormat.mjs").decision, "deny");

    const { root: open } = await fixture("consolidation");
    const search = (tool_name, tool_input) =>
        verdict(
            hook(
                "search-guard",
                {
                    tool_name,
                    tool_input,
                    agent_type: "refactor:quality-specialist",
                    agent_id: "a",
                },
                open
            )
        ).decision;
    put(open, `${FOLDER}/page.tsx`, "x\n");
    assert.equal(search("Glob", { pattern: `${FOLDER}/*.tsx` }), "pass");
    assert.equal(search("Grep", { pattern: "x", path: join(open, FOLDER) }), "pass");
    assert.equal(search("Glob", { pattern: `${AUDIT_REL}/[d]iscoveries/*` }), "deny");
});
