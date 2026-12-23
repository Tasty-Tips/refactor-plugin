/**
 * The CLI as skills and agents use it: by exit code and printed lines. Also the property the
 * whole plugin rests on: a copy of the plugin directory, outside any repository and with
 * nothing installed, runs through `bin/refactor-audit` (that is how Claude Code installs it).
 */

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { main, repositoryRoot } from "../scripts/cli.mjs";

const PLUGIN_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const VERSION = JSON.parse(
    readFileSync(join(PLUGIN_ROOT, ".claude-plugin", "plugin.json"), "utf8")
).version;
const EXAMPLE = join(PLUGIN_ROOT, "examples", "refactor.config.example.json");

/** Runs the CLI in-process and collects what it printed. */
async function run(argv, cwd = PLUGIN_ROOT) {
    const out = [];
    const err = [];
    const code = await main(argv, {
        cwd,
        io: { out: (line) => out.push(line), err: (line) => err.push(line) },
    });
    return { code, out: out.join("\n"), err: err.join("\n") };
}

const temporaryDirs = [];
after(() => {
    for (const dir of temporaryDirs) rmSync(dir, { recursive: true, force: true });
});

/** A fresh temporary directory, removed when the suite ends. */
function temporaryDir(prefix) {
    const dir = mkdtempSync(join(tmpdir(), prefix));
    temporaryDirs.push(dir);
    return dir;
}

/** A fresh directory that looks like a repository root, optionally with a project config. */
function repository(config) {
    const root = temporaryDir("refactor-plugin-test-");
    mkdirSync(join(root, ".git"));
    if (config !== undefined) {
        mkdirSync(join(root, ".claude"));
        writeFileSync(join(root, ".claude", "refactor.config.json"), config);
    }
    return root;
}

test("version prints the manifest's version", async () => {
    assert.deepEqual(await run(["version"]), { code: 0, out: VERSION, err: "" });
});

test("validate accepts the example config, schema taken from the file name", async () => {
    const { code, out } = await run(["validate", EXAMPLE]);
    assert.equal(code, 0);
    assert.match(out, /^valid: .*\(project-config\)$/);
});

test("validate exits 1 and lists the problems of an invalid document", async () => {
    const root = repository('{ "schemaVersion": 1, "artifactRoot": "/abs" }');
    const { code, err } = await run(["validate", join(root, ".claude", "refactor.config.json")]);
    assert.equal(code, 1);
    assert.match(err, /\/artifactRoot: must match pattern/);
});

test("validate exits 1 on a file that is not JSON", async () => {
    const root = repository("{ not json");
    const { code, err } = await run(["validate", join(root, ".claude", "refactor.config.json")]);
    assert.equal(code, 1);
    assert.match(err, /not valid JSON/);
});

test("validate exits 2 when it cannot run as asked", async () => {
    const cases = [
        [["validate"], /Usage/],
        [["validate", "missing/refactor.config.json"], /no such file/],
        [["validate", PLUGIN_ROOT, "--schema", "project-config"], /cannot read/],
        [
            ["validate", join(PLUGIN_ROOT, ".claude-plugin", "plugin.json")],
            /cannot tell the schema/,
        ],
        [["validate", EXAMPLE, "--schema", "nope"], /unknown schema "nope"/],
        [["validate", EXAMPLE, "--schema"], /Usage/],
        [["frobnicate"], /Usage/],
        [[], /Usage/],
    ];
    for (const [argv, message] of cases) {
        const { code, err } = await run(argv);
        assert.equal(code, 2, argv.join(" "));
        assert.match(err, message, argv.join(" "));
    }
});

test("validate resolves a relative file against the directory it is run in", async () => {
    const root = repository(readFileSync(EXAMPLE, "utf8"));
    assert.equal((await run(["validate", ".claude/refactor.config.json"], root)).code, 0);
});

test("validate takes the schema from --schema for any file name", async () => {
    const root = repository();
    const file = join(root, "anything.json");
    writeFileSync(file, readFileSync(EXAMPLE));
    assert.equal((await run(["validate", "--schema", "project-config", file])).code, 0);
});

test("status reports a repository without a project config", async () => {
    const { code, out } = await run(["status"], repository());
    assert.equal(code, 0);
    assert.equal(
        out,
        `refactor plugin ${VERSION}\nproject config: none (.claude/refactor.config.json does not exist)`
    );
});

test("status finds the config from a subdirectory of the repository", async () => {
    const root = repository(readFileSync(EXAMPLE, "utf8"));
    mkdirSync(join(root, "packages", "a"), { recursive: true });
    assert.equal(repositoryRoot(join(root, "packages", "a")), root);
    const { out } = await run(["status"], join(root, "packages", "a"));
    assert.match(out, /project config: \.claude\/refactor\.config\.json, valid$/m);
});

test("status reports an invalid config with its problems and still exits 0", async () => {
    const { code, out } = await run(["status"], repository('{ "schemaVersion": 1 }'));
    assert.equal(code, 0);
    assert.match(
        out,
        /refactor\.config\.json, invalid\n {2}\(document\): must have required property 'artifactRoot'/
    );
});

test("a bare copy of the plugin runs with nothing installed, by either entry point", () => {
    // The temporary directory is reached through a symlink on macOS, as an installed plugin
    // can be: both entry points must still recognise themselves
    const copy = join(temporaryDir("refactor-plugin-copy-"), "refactor");
    cpSync(PLUGIN_ROOT, copy, {
        recursive: true,
        filter: (source) => !/[\\/](node_modules|evals|tests)$/.test(source),
    });
    const bin = join(copy, "bin", "refactor-audit");
    const cli = join(copy, "scripts", "cli.mjs");
    const cwd = repository();
    const options = { cwd, encoding: "utf8" };
    const example = join(copy, "examples", "refactor.config.example.json");
    assert.equal(execFileSync(bin, ["version"], options).trim(), VERSION);
    assert.equal(execFileSync(process.execPath, [cli, "version"], options).trim(), VERSION);
    assert.match(execFileSync(bin, ["validate", example], options), /^valid: /);
    assert.equal(spawnSync(bin, ["validate", "nope.json"], { cwd }).status, 2);
    assert.equal(spawnSync(process.execPath, [cli, "validate", "nope.json"], { cwd }).status, 2);
});
