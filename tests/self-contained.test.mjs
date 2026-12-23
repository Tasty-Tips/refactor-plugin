/**
 * The plugin installs by being copied: Claude Code puts the plugin folder in a cache and runs
 * it there, with no package manager. So every module the plugin's code loads must be a file of
 * the plugin itself or a Node built-in, and no manifest may declare runtime dependencies.
 * One exception, kept to `scripts/dev/`: the maintainer's validator generator loads Ajv from a
 * temporary install; users and CI never run it.
 * Eval fixtures are other repositories' code and are not part of the plugin's own code.
 */

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const PLUGIN_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SKIPPED_DIRS = new Set(["node_modules", "fixtures", "results"]);

/** Every file under the plugin root, fixtures and run output left out. */
function pluginFiles(dir = PLUGIN_ROOT) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        if (entry.isDirectory()) {
            return SKIPPED_DIRS.has(entry.name) ? [] : pluginFiles(join(dir, entry.name));
        }
        return [join(dir, entry.name)];
    });
}

/** The module specifiers a source text loads: static and dynamic imports, re-exports, require. */
export function moduleSpecifiers(source) {
    const patterns = [
        /\b(?:import|export)\s+(?:[^"'()]*?\sfrom\s+)?["']([^"']+)["']/g,
        /\b(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)/g,
    ];
    return patterns.flatMap((re) => [...source.matchAll(re)].map((match) => match[1]));
}

/** Files in bin/ have no extension but are Node scripts all the same. */
const isExecutableEntry = (file) => relative(PLUGIN_ROOT, file).split(sep)[0] === "bin";

const isOwnOrBuiltin = (specifier) =>
    specifier.startsWith("./") || specifier.startsWith("../") || specifier.startsWith("node:");

test("the specifier scan sees every way of loading a module", () => {
    // Kept in a text file: as source here, the scan below would read the samples as imports
    const source = readFileSync(
        join(PLUGIN_ROOT, "tests", "data", "specifiers.sample.txt"),
        "utf8"
    );
    assert.deepEqual(moduleSpecifiers(source).sort(), [
        "./b.mjs",
        "node:fs",
        "pkg-a",
        "pkg-c",
        "pkg-d",
        "pkg-e",
    ]);
});

test("plugin code imports only its own files and Node built-ins", () => {
    const offenders = pluginFiles()
        .filter((file) => /\.[cm]?js$/.test(file) || isExecutableEntry(file))
        .flatMap((file) =>
            moduleSpecifiers(readFileSync(file, "utf8"))
                .filter((specifier) => !isOwnOrBuiltin(specifier))
                .map((specifier) => `${relative(PLUGIN_ROOT, file)} loads "${specifier}"`)
        );
    assert.deepEqual(offenders, []);
});

test("only the maintainer tools in scripts/dev can load a module from outside the plugin", () => {
    // createRequire resolves from any directory, which the specifier scan cannot follow. The
    // validator generator needs it to load Ajv from a temporary install; nothing a user runs may
    const offenders = pluginFiles()
        .filter((file) => /\.[cm]?js$/.test(file) || isExecutableEntry(file))
        .filter((file) => !relative(PLUGIN_ROOT, file).startsWith(join("scripts", "dev") + sep))
        .filter((file) => /\bcreateRequire\s*\(/.test(readFileSync(file, "utf8")))
        .map((file) => relative(PLUGIN_ROOT, file));
    assert.deepEqual(offenders, []);
});

test("no package.json in the plugin declares runtime dependencies", () => {
    const offenders = pluginFiles()
        .filter((file) => file.endsWith("package.json"))
        .filter((file) => {
            const manifest = JSON.parse(readFileSync(file, "utf8"));
            return Object.keys(manifest.dependencies ?? {}).length > 0;
        })
        .map((file) => relative(PLUGIN_ROOT, file));
    assert.deepEqual(offenders, []);
});
