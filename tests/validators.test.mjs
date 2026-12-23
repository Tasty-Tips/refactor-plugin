/**
 * The committed validators belong to the committed schemas. Ajv generates the validators and
 * is installed nowhere this suite runs, so the proof is by hash: the generator recorded what
 * it read and what it wrote in `scripts/validators/manifest.json`, and this suite recomputes
 * both. A schema changed without regenerating, a validator edited by hand, or a schema with
 * no validator fails here. That the generated code enforces the schema is shown on the
 * project config: the documented example passes and each kind of mistake is reported where
 * it is.
 */

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { schemaHash, textHash } from "../scripts/lib/hashing.mjs";
import { schemaNames, validateDocument } from "../scripts/lib/validate.mjs";

const PLUGIN_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const REGENERATE = "run `node scripts/dev/generate-validators.mjs` and commit the result";

const manifest = JSON.parse(
    readFileSync(join(PLUGIN_ROOT, "scripts", "validators", "manifest.json"), "utf8")
);
const read = (path) => readFileSync(join(PLUGIN_ROOT, path), "utf8");
const example = () => JSON.parse(read("examples/refactor.config.example.json"));

test("every schema has a validator and every validator a schema", () => {
    const schemas = readdirSync(join(PLUGIN_ROOT, "schemas"))
        .filter((file) => file.endsWith(".schema.json"))
        .map((file) => file.slice(0, -".schema.json".length))
        .sort();
    const validators = readdirSync(join(PLUGIN_ROOT, "scripts", "validators"))
        .filter((file) => file.endsWith(".validate.mjs"))
        .map((file) => file.slice(0, -".validate.mjs".length))
        .sort();
    assert.deepEqual(schemaNames(), schemas, REGENERATE);
    assert.deepEqual(validators, schemas, REGENERATE);
});

test("each validator was generated from the schema as committed", () => {
    for (const [name, entry] of Object.entries(manifest.schemas)) {
        assert.equal(
            schemaHash(read(entry.schema)),
            entry.schemaSha256,
            `${name}: the schema changed; ${REGENERATE}`
        );
        assert.equal(
            textHash(read(entry.validator)),
            entry.validatorSha256,
            `${name}: the validator is not the generated one; ${REGENERATE}`
        );
    }
    for (const [file, hash] of Object.entries(manifest.runtime)) {
        assert.equal(textHash(read(file)), hash, `${file} changed; ${REGENERATE}`);
    }
});

test("a schema's hash ignores layout and follows content", () => {
    assert.equal(schemaHash('{"type":"object"}'), schemaHash('{\n    "type": "object"\n}\n'));
    assert.notEqual(schemaHash('{"type":"object"}'), schemaHash('{"type":"array"}'));
});

test("the documented example config is valid", async () => {
    assert.deepEqual(await validateDocument("project-config", example()), {
        valid: true,
        errors: [],
    });
});

test("the smallest config is a version and an artifact root", async () => {
    const { valid } = await validateDocument("project-config", {
        schemaVersion: 1,
        artifactRoot: "audits",
    });
    assert.equal(valid, true);
});

const INVALID_CONFIGS = [
    [
        "no artifact root",
        (c) => delete c.artifactRoot,
        "(document): must have required property 'artifactRoot'",
    ],
    [
        "an unknown schema version",
        (c) => (c.schemaVersion = 2),
        "/schemaVersion: must be equal to constant: 1",
    ],
    [
        "a misspelt key",
        (c) => (c.artifactsRoot = "x"),
        '(document): must NOT have additional properties ("artifactsRoot")',
    ],
    [
        "an absolute artifact root",
        (c) => (c.artifactRoot = "/tmp/audits"),
        "/artifactRoot: must match pattern",
    ],
    [
        "an artifact root outside the repository",
        (c) => (c.artifactRoot = "docs/../../audits"),
        "/artifactRoot: must match pattern",
    ],
    [
        "an artifact root that leaves the repository after a line break",
        (c) => (c.artifactRoot = "a\n/../../x"),
        "/artifactRoot: must match pattern",
    ],
    [
        "an artifact root with a drive letter",
        (c) => (c.artifactRoot = "C:/audits"),
        "/artifactRoot: must match pattern",
    ],
    [
        "a backslash path",
        (c) => (c.artifactRoot = "docs\\audits"),
        "/artifactRoot: must match pattern",
    ],
    [
        "a base branch that reads as an option",
        (c) => (c.baseBranch = "--output=x"),
        "/baseBranch: must match pattern",
    ],
    [
        "a home-relative convention file",
        (c) => (c.conventions = ["~/notes.md"]),
        "/conventions/0: must match pattern",
    ],
    [
        "a convention file listed twice",
        (c) => (c.conventions = ["A.md", "A.md"]),
        "/conventions: must NOT have duplicate items",
    ],
    [
        "an exclusion without a reason",
        (c) => (c.exclude = [{ path: "vendor/" }]),
        "/exclude/0: must have required property 'reason'",
    ],
    [
        "an empty check command",
        (c) => (c.checks.full = [{ command: "" }]),
        "/checks/full/0/command: must NOT have fewer than 1 characters",
    ],
    [
        "an unknown role",
        (c) => (c.models.orchestrator = { model: "opus" }),
        '/models: must NOT have additional properties ("orchestrator")',
    ],
    [
        "an unknown effort",
        (c) => (c.models.verifier.effort = "extreme"),
        "/models/verifier/effort: must be equal to one of the allowed values",
    ],
];

for (const [name, breakIt, expected] of INVALID_CONFIGS) {
    test(`a config with ${name} is rejected, naming the place`, async () => {
        const config = example();
        breakIt(config);
        const { valid, errors } = await validateDocument("project-config", config);
        assert.equal(valid, false);
        assert.ok(
            errors.some((error) => error.startsWith(expected)),
            `expected an error starting with "${expected}", got ${JSON.stringify(errors)}`
        );
    });
}

test("every problem in a document is reported, not only the first", async () => {
    const { errors } = await validateDocument("project-config", { schemaVersion: 2 });
    assert.equal(errors.length, 2);
});

test("an unknown schema name is an error, not a pass", async () => {
    await assert.rejects(validateDocument("no-such-schema", {}), /unknown schema/);
});
