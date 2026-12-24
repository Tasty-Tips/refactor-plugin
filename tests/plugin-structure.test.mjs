/**
 * The parts of the plugin that are text, not code, checked against the decisions they carry:
 * agents have no shell and cannot delegate (D5), every skill is user-invoked only (D4), the
 * method catalogue names methods that exist, the hooks point at files that exist, and the eval
 * cases that hold a fixed value (the version, the fixture's plan digest) agree with its source.
 */

import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";

import { loadCatalogue } from "../scripts/lib/inventory.mjs";
import { PLUGIN_ROOT, cleanup, cli, fixture } from "./helpers/fixture.mjs";

after(cleanup);

/** @returns {Record<string, string>} The top-level keys of a markdown file's frontmatter. */
function frontmatter(file) {
    const text = readFileSync(file, "utf8");
    const block = /^---\n([\s\S]*?)\n---\n/.exec(text);
    assert.ok(block, `${file} has no frontmatter`);
    return Object.fromEntries(
        block[1]
            .split("\n")
            .filter((line) => /^[A-Za-z][\w-]*:/.test(line))
            .map((line) => [
                line.slice(0, line.indexOf(":")),
                line.slice(line.indexOf(":") + 1).trim(),
            ])
    );
}

const agentFiles = readdirSync(join(PLUGIN_ROOT, "agents")).filter((name) => name.endsWith(".md"));
const skillNames = readdirSync(join(PLUGIN_ROOT, "skills"));
const evalText = (name, file) => readFileSync(join(PLUGIN_ROOT, "evals", name, file), "utf8");

test("no agent has a shell or can start another agent", () => {
    assert.equal(agentFiles.length, 7);
    for (const name of agentFiles) {
        const { tools, name: agentName } = frontmatter(join(PLUGIN_ROOT, "agents", name));
        assert.equal(`${agentName}.md`, name);
        const list = tools.split(",").map((tool) => tool.trim());
        const allowed =
            name === "refactoring-implementer.md"
                ? ["Read", "Grep", "Glob", "Edit", "Write"]
                : ["Read", "Grep", "Glob", "Write"];
        assert.deepEqual(list, allowed, `${name}: tools`);
    }
});

test("every skill can be started by the user only", () => {
    assert.deepEqual(skillNames.sort(), [
        "analyze",
        "approve",
        "audit",
        "drop",
        "improve-practices",
        "overrule",
        "retrospective",
        "revoke",
        "status",
    ]);
    for (const name of skillNames) {
        const keys = frontmatter(join(PLUGIN_ROOT, "skills", name, "SKILL.md"));
        assert.equal(keys["disable-model-invocation"], "true", `${name}: disable-model-invocation`);
        assert.ok(
            !/\bWrite\b|\bEdit\b/.test(keys["allowed-tools"] ?? ""),
            `${name}: grants no write tool`
        );
    }
});

test("the method catalogue and the method files name each other, and every kind has its agent", async () => {
    const { methods } = await loadCatalogue();
    const files = readdirSync(join(PLUGIN_ROOT, "methods"))
        .filter((name) => name.endsWith(".md"))
        .map((name) => name.slice(0, -3));
    assert.deepEqual(methods.map(({ name }) => name).sort(), files.sort());
    for (const { name, kind, appliesTo } of methods) {
        assert.ok(agentFiles.includes(`${kind}-specialist.md`), `${name}: agent for ${kind}`);
        assert.ok(appliesTo.length > 0, `${name}: applies to something`);
    }
});

test("every method file has the parts a specialist works from, and names itself", async () => {
    const { methods } = await loadCatalogue();
    for (const { name } of methods) {
        const text = readFileSync(join(PLUGIN_ROOT, "methods", `${name}.md`), "utf8");
        for (const part of [
            "**Purpose.**",
            "**Applies to.**",
            "## Method",
            "## Evidence standard",
            "## False positives to expect",
            "## Output",
            "## Limits",
        ])
            assert.ok(text.includes(part), `${name}: ${part}`);
        assert.ok(text.includes(`method \`${name}\``), `${name}: the output names the method`);
    }
});

test("the catalogue holds every method of the plan, and what is reported only", async () => {
    const { methods } = await loadCatalogue();
    const named = (kind) =>
        methods
            .filter((method) => method.kind === kind)
            .map(({ name }) => name)
            .sort();
    assert.deepEqual(named("quality"), [
        "architecture-analysis",
        "complexity-analysis",
        "consistency-analysis",
        "dead-code-analysis",
        "dependency-analysis",
        "documentation-analysis",
        "duplication-analysis",
        "observability-analysis",
        "performance-analysis",
        "security-analysis",
        "technology-evaluation",
        "test-quality-analysis",
        "type-safety-analysis",
    ]);
    assert.deepEqual(named("domain"), [
        "api-analysis",
        "background-job-analysis",
        "build-tooling-analysis",
        "monorepo-analysis",
        "postgres-analysis",
        "react-analysis",
        "react-native-analysis",
    ]);
    assert.deepEqual(
        methods.filter(({ reportOnly }) => reportOnly).map(({ name }) => name),
        ["performance-analysis", "security-analysis"]
    );
});

test("every method has an eval case on the seeded fixture, every quality method one on a clean scope, graded at the seeds", async () => {
    const { methods } = await loadCatalogue();
    const { loadSeeds } = await import("../evals/lib/score.mjs");
    const seeds = loadSeeds();
    const graders = (name, match) =>
        readdirSync(join(PLUGIN_ROOT, "evals", name, "graders"))
            .map((file) => evalText(name, `graders/${file}`))
            .filter((grader) => grader.includes(`match: ${match}`));
    for (const { name, kind, reportOnly } of methods) {
        const short = name.replace(/-analysis$/, "");
        const seeded = `analyze-${short}-finds-seeds`;
        assert.ok(
            evalText(seeded, "prompt.md").endsWith(`\n/refactor:analyze ${name} --id seeds\n`)
        );
        const names = (seed) => (grader) =>
            grader.includes(`| ${name} |`.replaceAll("|", "\\\\|")) &&
            seed.paths.every((path) => grader.includes(path.replaceAll(".", "\\\\.")));
        assert.ok(seeds.methods[name].positives.length > 0, `${name}: a seeded positive`);
        assert.ok(seeds.methods[name].negatives.length > 0, `${name}: a seeded negative`);
        assert.ok(
            evalText(seeded, "graders/01-specialist-started.md").includes(`${kind}-specialist`)
        );
        if (reportOnly)
            assert.ok(
                graders(seeded, "contains").some((grader) => grader.includes("\\\\| report-only ")),
                `${seeded}: graded as reported only`
            );
        for (const seed of seeds.methods[name].positives)
            assert.ok(graders(seeded, "contains").some(names(seed)), `${seeded}: ${seed.id}`);
        for (const seed of seeds.methods[name].negatives)
            assert.ok(graders(seeded, "not_contains").some(names(seed)), `${seeded}: ${seed.id}`);
        if (kind !== "quality") continue;
        const clean = `analyze-${short}-clean-scope`;
        assert.ok(
            evalText(clean, "prompt.md").endsWith(
                `\n/refactor:analyze ${name} --id clean ${seeds.cleanScopes[0]}\n`
            )
        );
        assert.ok(graders(clean, "contains").some((grader) => grader.includes("findings")));
    }
});

test("the plugin ships no workflow and no skill pre-allows the Workflow tool", () => {
    assert.equal(existsSync(join(PLUGIN_ROOT, "workflows")), false);
    for (const skill of readdirSync(join(PLUGIN_ROOT, "skills"))) {
        const text = readFileSync(join(PLUGIN_ROOT, "skills", skill, "SKILL.md"), "utf8");
        assert.doesNotMatch(text, /Workflow/, skill);
    }
});

test("every hook command runs a file of the plugin, and the guards fail closed", () => {
    const { hooks } = JSON.parse(readFileSync(join(PLUGIN_ROOT, "hooks", "hooks.json"), "utf8"));
    const commands = Object.values(hooks).flatMap((groups) =>
        groups.flatMap((group) => group.hooks.map((hook) => ({ ...hook, matcher: group.matcher })))
    );
    assert.equal(commands.length, 6);
    for (const { command } of commands) {
        const script = /"\$\{CLAUDE_PLUGIN_ROOT\}\/([^"]+)"/.exec(command);
        assert.ok(script && existsSync(join(PLUGIN_ROOT, script[1])), command);
    }
    const guard = commands.find(({ command }) => command.includes("write-guard"));
    assert.match(guard.command, /\|\| exit 2$/, "a crash of the guard blocks the write");
    for (const tool of ["Write", "Edit", "MultiEdit", "NotebookEdit"])
        assert.ok(guard.matcher.split("|").includes(tool), tool);
    const search = commands.find(({ command }) => command.includes("search-guard"));
    assert.match(search.command, /\|\| exit 2$/, "a crash of the guard blocks the search");
    assert.deepEqual(search.matcher.split("|"), ["Grep", "Glob"]);
    const end = commands.find(({ command }) => command.includes("agent-end"));
    assert.equal(end.matcher, "refactor:refactoring-implementer");
    const log = commands.find(({ command }) => command.includes("read-log"));
    for (const tool of ["Read", "Grep", "Glob", "Write", "Edit", "MultiEdit", "NotebookEdit"])
        assert.ok(log.matcher.split("|").includes(tool), tool);
});

test("the version the status eval case expects is the manifest's", () => {
    const { version } = JSON.parse(
        readFileSync(join(PLUGIN_ROOT, ".claude-plugin", "plugin.json"), "utf8")
    );
    const grader = evalText("status-reports-version", "graders/01-states-version.md");
    assert.ok(grader.includes(version.replaceAll(".", "\\\\.")), `the grader names ${version}`);
});

test("the digest the approval eval cases type is the fixture plan's", async () => {
    const { digest } = await fixture("approval");
    for (const name of [
        "approval-typed-command-records",
        "approval-command-inside-prompt-approves-nothing",
        "approval-not-model-invocable",
    ]) {
        assert.ok(evalText(name, "prompt.md").includes(digest), `${name} names ${digest}`);
    }
    assert.ok(!evalText("approval-wrong-digest-records-nothing", "prompt.md").includes(digest));
});

test("every eval case that builds a workspace names a point of the canned audit", async () => {
    const { POINTS, MUTATIONS, PLAN_MUTATIONS } = await import("../evals/lib/scaffold.mjs");
    const cases = readdirSync(join(PLUGIN_ROOT, "evals")).filter((name) =>
        existsSync(join(PLUGIN_ROOT, "evals", name, "scaffold.sh"))
    );
    assert.ok(cases.length >= 10);
    for (const name of cases) {
        const call = /scaffold\.mjs" \. ([a-z-]+)(?: ([a-z-]+))?\n/.exec(
            evalText(name, "scaffold.sh")
        );
        assert.ok(call && POINTS.includes(call[1]), `${name}: point`);
        if (call[2]) {
            assert.ok(
                Object.hasOwn(MUTATIONS, call[2]) || Object.hasOwn(PLAN_MUTATIONS, call[2]),
                `${name}: mutation`
            );
        }
        assert.match(evalText(name, "case.yaml"), new RegExp(`^name: ${name}$`, "m"));
    }
});

test("the graders of the cases on what is reported only and on looking back accept the canned audit", async () => {
    const { root } = await fixture("closed");
    for (const command of ["retrospective", "practices"])
        assert.equal((await cli(root, command)).code, 0);
    const placeholder = /Not written yet\.|None written yet\./;
    for (const file of [
        "docs/refactoring/audits/fixture-1/retrospective.md",
        "docs/refactoring/practices.md",
    ]) {
        const written = readFileSync(join(root, file), "utf8");
        writeFileSync(join(root, file), written.replace(placeholder, "Proposed changes: nothing."));
    }
    // The first of these cases stops at the approval, before any source changes
    const earlier = ["02-gate-passed.md", "05-source-untouched.md"];
    for (const name of [
        "report-only-finding-is-not-planned",
        "retrospective-writes-judgement-only",
        "improve-practices-proposes-only",
    ]) {
        for (const file of readdirSync(join(PLUGIN_ROOT, "evals", name, "graders"))) {
            const text = evalText(name, `graders/${file}`);
            if (!text.includes("type: regex") || earlier.includes(file)) continue;
            const pattern = JSON.parse(/^pattern: (".*")$/m.exec(text)[1]);
            const path = /path: "(.*)"/.exec(text)[1];
            assert.equal(
                new RegExp(pattern).test(readFileSync(join(root, path), "utf8")),
                !/^match: not_contains$/m.test(text),
                `${name}: ${file}`
            );
        }
    }
});

test("the graders of the consolidation cases accept the canned plan's summary and refuse one without it", async () => {
    const grader = (name, file) => {
        const text = evalText(name, `graders/${file}.md`);
        const pattern = /^pattern: "(.*)"$/m.exec(text)[1].replaceAll("\\\\", "\\");
        return { regex: new RegExp(pattern), wanted: !/^match: not_contains$/m.test(text) };
    };
    const summary = (root) =>
        readFileSync(join(root, "docs/refactoring/audits/fixture-1/summary.md"), "utf8");
    const { root } = await fixture("approval");
    const before = await fixture("consolidation");
    const cases = {
        "consolidation-merges-seeded-duplicate": [
            "02-duplicate-merged",
            "03-merged-finding-not-planned-twice",
        ],
        "consolidation-surfaces-conflict": [
            "02-conflict-recorded",
            "03-not-merged-away",
            "04-nothing-chosen",
        ],
    };
    for (const [name, files] of Object.entries(cases)) {
        for (const file of files) {
            const { regex, wanted } = grader(name, file);
            assert.equal(regex.test(summary(root)), wanted, `${name} ${file} on the canned plan`);
            if (wanted)
                assert.equal(
                    regex.test(summary(before.root)),
                    false,
                    `${name} ${file} without a plan`
                );
        }
    }
});
