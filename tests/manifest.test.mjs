/**
 * The plugin manifest's own invariants: what `claude plugin validate` cannot know. Slash
 * commands are `/refactor:<skill>` and agents `refactor:<agent>`, so the name is a contract;
 * the version is what an audit records and compares when it resumes.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const PLUGIN_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(
    readFileSync(join(PLUGIN_ROOT, ".claude-plugin", "plugin.json"), "utf8")
);

test("the plugin is named refactor", () => {
    assert.equal(manifest.name, "refactor");
});

test("the version is plain semver, so audits can record and compare it", () => {
    assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
});

test("the manifest depends on no other plugin", () => {
    assert.equal(manifest.dependencies, undefined);
});
