/**
 * Maintainer tool: generates `scripts/validators/<name>.validate.mjs` from every
 * `schemas/<name>.schema.json` with Ajv's standalone code generation, and records in
 * `scripts/validators/manifest.json` the hashes that prove the two belong together
 * (checked by `tests/validators.test.mjs`).
 *
 *   node scripts/dev/generate-validators.mjs           write the validators and the manifest
 *   node scripts/dev/generate-validators.mjs --check   exit 1 if the committed files differ
 *
 * Ajv is not a dependency of the plugin. This script is the only code that uses it, and the
 * only code in the plugin that loads a module from outside the plugin: it installs Ajv and its
 * dependencies as the lockfile in `scripts/dev/ajv/` pins them into a fresh temporary directory
 * on every run (needs npm and network access) and loads it from there. To move to another Ajv:
 * change the version here and in `scripts/dev/ajv/package.json`, run
 * `npm install --package-lock-only` there, and review the generated diff. Plugin users and CI never run it. The generated code asks for
 * Ajv's runtime helpers by package path; those are rewritten to the copies in
 * `scripts/validators/runtime/`, and a helper with no copy there stops the generation.
 */

import { execFileSync } from "node:child_process";
import {
    copyFileSync,
    existsSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { schemaHash, textHash } from "../lib/hashing.mjs";
import { PLUGIN_ROOT } from "../lib/plugin-info.mjs";

const AJV_VERSION = "8.20.0";
const PINS_DIR = join(PLUGIN_ROOT, "scripts", "dev", "ajv");
const SCHEMAS_DIR = join(PLUGIN_ROOT, "schemas");
const VALIDATORS_DIR = join(PLUGIN_ROOT, "scripts", "validators");
const SCHEMA_SUFFIX = ".schema.json";
const RUNTIME_REQUIRE = /const (\w+) = require\("ajv\/dist\/runtime\/(\w+)"\)\.default;/g;

/**
 * Installs Ajv and its dependencies, each at the version and checksum of the committed
 * lockfile (`scripts/dev/ajv/`), into a fresh temporary directory and returns a `require`
 * bound to it. Fresh every run: a directory with a predictable name could be left
 * half-installed, or be prepared by someone else on a machine with a shared temporary
 * directory. No install script runs.
 *
 * @returns {NodeJS.Require}
 */
function ajvRequire() {
    const installDir = mkdtempSync(join(tmpdir(), "refactor-plugin-ajv-"));
    for (const file of ["package.json", "package-lock.json"])
        copyFileSync(join(PINS_DIR, file), join(installDir, file));
    // npm is a script on Windows, which only a shell starts; the arguments are fixed
    execFileSync("npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund"], {
        cwd: installDir,
        stdio: "inherit",
        shell: process.platform === "win32",
    });
    const ajvManifest = join(installDir, "node_modules", "ajv", "package.json");
    const installed = JSON.parse(readFileSync(ajvManifest, "utf8")).version;
    if (installed !== AJV_VERSION) {
        throw new Error(
            `[generate-validators] npm installed ajv ${installed}, expected ${AJV_VERSION}`
        );
    }
    return createRequire(join(installDir, "noop.js"));
}

/**
 * Points the generated code's runtime helpers at the plugin's own copies.
 *
 * @param {string} code Ajv's standalone module code.
 * @param {string} schemaName For the error message.
 * @returns {string}
 */
function useBundledRuntime(code, schemaName) {
    const rewritten = code.replace(RUNTIME_REQUIRE, (_, binding, helper) => {
        if (!existsSync(join(VALIDATORS_DIR, "runtime", `${helper}.mjs`))) {
            throw new Error(
                `[generate-validators] ${schemaName} needs Ajv's runtime helper "${helper}", which has no copy in scripts/validators/runtime/`
            );
        }
        return `import ${binding} from "./runtime/${helper}.mjs";`;
    });
    if (/\brequire\s*\(/.test(rewritten)) {
        throw new Error(
            `[generate-validators] the validator for ${schemaName} still loads a module the plugin does not hold`
        );
    }
    return rewritten;
}

/**
 * @returns {Map<string, string>} File name in `scripts/validators/` → content.
 */
function generate() {
    const load = ajvRequire();
    const Ajv2020 = load("ajv/dist/2020").default;
    const standaloneCode = load("ajv/dist/standalone").default;

    const schemaFiles = readdirSync(SCHEMAS_DIR)
        .filter((file) => file.endsWith(SCHEMA_SUFFIX))
        .sort();
    const schemas = schemaFiles.map((file) => {
        const text = readFileSync(join(SCHEMAS_DIR, file), "utf8");
        return { file, name: file.slice(0, -SCHEMA_SUFFIX.length), text, schema: JSON.parse(text) };
    });

    // One instance holding every schema, so a schema can refer to another by its $id
    const ajv = new Ajv2020({
        schemas: schemas.map(({ schema }) => schema),
        code: { source: true, esm: true, lines: true },
        allErrors: true,
        strict: true,
    });

    const files = new Map();
    const manifest = { generator: `ajv@${AJV_VERSION}`, schemas: {}, runtime: {} };
    for (const { file, name, text, schema } of schemas) {
        const validate = ajv.getSchema(schema.$id);
        if (!validate) throw new Error(`[generate-validators] ${file} has no $id`);
        const validatorFile = `${name}.validate.mjs`;
        const code =
            `// Generated from schemas/${file} by scripts/dev/generate-validators.mjs. Do not edit.\n` +
            useBundledRuntime(standaloneCode(ajv, validate), name) +
            "\n";
        files.set(validatorFile, code);
        manifest.schemas[name] = {
            schema: `schemas/${file}`,
            schemaSha256: schemaHash(text),
            validator: `scripts/validators/${validatorFile}`,
            validatorSha256: textHash(code),
        };
    }
    // The helpers the validators import are part of what was generated against
    for (const file of readdirSync(join(VALIDATORS_DIR, "runtime")).sort()) {
        if (!file.endsWith(".mjs")) continue;
        manifest.runtime[`scripts/validators/runtime/${file}`] = textHash(
            readFileSync(join(VALIDATORS_DIR, "runtime", file), "utf8")
        );
    }
    files.set("manifest.json", `${JSON.stringify(manifest, null, 4)}\n`);
    return files;
}

const files = generate();
if (process.argv.includes("--check")) {
    const stale = [...files].filter(([name, content]) => {
        const path = join(VALIDATORS_DIR, name);
        return !existsSync(path) || textHash(readFileSync(path, "utf8")) !== textHash(content);
    });
    for (const [name] of stale) console.error(`stale: scripts/validators/${name}`);
    process.exitCode = stale.length > 0 ? 1 : 0;
} else {
    for (const [name, content] of files) writeFileSync(join(VALIDATORS_DIR, name), content);
    console.log(`wrote ${[...files.keys()].join(", ")} to scripts/validators/`);
}
