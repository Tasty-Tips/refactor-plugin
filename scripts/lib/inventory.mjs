/**
 * The inventory (every tracked file in scope with what it is, and what is left out with its
 * reason), the method catalogue (which files a method applies to: by category and, for a
 * method of one technology, by the technology of the packages around the file) and the
 * assignments that divide the inventory among specialists. All of it is derived from git, the
 * project config and the plugin's own catalogue, so running it twice gives the same documents:
 * a resumed audit never gains a second set of assignments.
 */

import { closeSync, lstatSync, openSync, readFileSync, readSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { trackedEntries } from "./git.mjs";
import { textHash } from "./hashing.mjs";
import { matchesPattern, recordable, underPath } from "./paths.mjs";
import { PLUGIN_ROOT } from "./plugin-info.mjs";
import { Problems, artifactRoot, readArtifact } from "./project.mjs";

/** Files that mark a directory as a package, in any ecosystem the plugin knows. */
const MANIFESTS = new Set(["package.json", "Cargo.toml", "go.mod", "pyproject.toml", "pom.xml"]);

const LOCKFILES = new Set([
    "package-lock.json",
    "npm-shrinkwrap.json",
    "pnpm-lock.yaml",
    "yarn.lock",
    "bun.lock",
    "bun.lockb",
    "Cargo.lock",
    "go.sum",
    "poetry.lock",
    "uv.lock",
    "Pipfile.lock",
    "Gemfile.lock",
    "composer.lock",
]);
const VENDORED = new Set(["node_modules", "vendor", "third_party"]);
// What generators write, not what a comment about generated things says: the two exact
// markers, or a line that opens with the statement
const GENERATED_EXACT = /@generated\b|\bDO NOT EDIT\b/;
const GENERATED_STATED =
    /^\W*(?:code generated\b|this file (?:is|was) (?:auto(?:matically)?[- ]?)?generated\b|auto-?generated\b|automatically generated\b)/im;
/** A name the records cannot hold, in a form they can: percent-encoded, segment by segment. */
const encoded = (path) =>
    path
        .split("/")
        .map((segment) =>
            encodeURIComponent(segment)
                .replace(/^~/, "%7E")
                .replace(/^\.\.$/, "%2E%2E")
        )
        .join("/");

const TEST_DIRS = new Set([
    "test",
    "tests",
    "__tests__",
    "__mocks__",
    "spec",
    "specs",
    "e2e",
    "fixtures",
    "__fixtures__",
    "testdata",
]);
const TEST_NAME = /(?:[._-](?:test|spec)\.[^.]+|_test\.go)$|^test_.*\.py$/;
const MIGRATION_DIRS = new Set(["migrations", "migrate"]);
const DOCUMENT_NAMES = /^(?:README|LICEN[CS]E|NOTICE|COPYING|AUTHORS|CHANGELOG|CONTRIBUTING)$/i;
const CONFIG_NAMES =
    /^(?:dockerfile(?:\..+)?|makefile|procfile|docker-compose\..*)$|\.config\.[cm]?[jt]s$|rc\.[cm]?js$/i;

const LANGUAGES = {
    js: "javascript",
    mjs: "javascript",
    cjs: "javascript",
    jsx: "javascript",
    ts: "typescript",
    mts: "typescript",
    cts: "typescript",
    tsx: "typescript",
    py: "python",
    go: "go",
    rs: "rust",
    java: "java",
    kt: "kotlin",
    swift: "swift",
    rb: "ruby",
    php: "php",
    cs: "csharp",
    c: "c",
    h: "c",
    cc: "cpp",
    cpp: "cpp",
    hpp: "cpp",
    m: "objective-c",
    mm: "objective-c",
    sql: "sql",
    sh: "shell",
    bash: "shell",
    zsh: "shell",
    css: "css",
    scss: "css",
    less: "css",
    html: "html",
    vue: "vue",
    svelte: "svelte",
    graphql: "graphql",
    proto: "protobuf",
};
const DOCUMENT_EXTENSIONS = new Set(["md", "mdx", "rst", "adoc", "txt"]);
const CONFIG_EXTENSIONS = new Set([
    "json",
    "jsonc",
    "json5",
    "yaml",
    "yml",
    "toml",
    "ini",
    "cfg",
    "conf",
    "env",
    "properties",
    "xml",
    "plist",
    "lock",
]);
const ASSET_EXTENSIONS = new Set([
    "png",
    "jpg",
    "jpeg",
    "gif",
    "webp",
    "avif",
    "ico",
    "icns",
    "bmp",
    "svg",
    "pdf",
    "ttf",
    "otf",
    "woff",
    "woff2",
    "eot",
    "mp3",
    "mp4",
    "mov",
    "wav",
    "webm",
    "zip",
    "gz",
    "tar",
    "jar",
    "wasm",
    "keystore",
    "p12",
]);

const HEAD_BYTES = 8192;
/** Above this, a file's lines are not counted: nobody reads it whole. */
const LINE_COUNT_LIMIT = 4 * 1024 * 1024;

/** Above this, a manifest is no manifest anybody wrote: it names no technology. */
const MANIFEST_LIMIT = 1024 * 1024;

/** The tables of a package.json whose keys are packages the code may use. */
const DEPENDENCY_TABLES = [
    "dependencies",
    "devDependencies",
    "peerDependencies",
    "optionalDependencies",
];

/**
 * @param {string} name The manifest's file name.
 * @param {string} text
 * @returns {Set<string>} What the manifest names, in lower case: the dependencies of a
 *   package.json, every word of a manifest in another format. A package.json that does not
 *   parse names nothing.
 */
function namedBy(name, text) {
    if (name !== "package.json")
        return new Set(
            text
                .toLowerCase()
                .split(/[^a-z0-9@/._-]+/)
                .filter(Boolean)
                // A Go module's major version is no part of what it is
                .map((word) => word.replace(/\/v\d+$/, ""))
        );
    let manifest;
    try {
        manifest = JSON.parse(text.replace(/^\uFEFF/, ""));
    } catch {
        return new Set();
    }
    return new Set(
        DEPENDENCY_TABLES.flatMap((table) => {
            const entries = manifest?.[table];
            return entries && typeof entries === "object" && !Array.isArray(entries)
                ? Object.keys(entries).map((entry) => entry.toLowerCase())
                : [];
        })
    );
}

const extensionOf = (name) => (name.includes(".") ? name.split(".").pop().toLowerCase() : "");

/**
 * @param {string} path Repository-relative.
 * @param {boolean} binary The file's first bytes are not text.
 * @returns {string} One of the categories of `schemas/inventory.schema.json`.
 */
export function categoryOf(path, binary = false) {
    const segments = path.split("/");
    const name = segments.pop();
    const extension = extensionOf(name);
    if (binary || ASSET_EXTENSIONS.has(extension)) return "asset";
    if (MANIFESTS.has(name)) return "manifest";
    if (segments.some((segment) => MIGRATION_DIRS.has(segment))) return "migration";
    if (segments.some((segment) => TEST_DIRS.has(segment)) || TEST_NAME.test(name)) return "test";
    if (DOCUMENT_EXTENSIONS.has(extension) || DOCUMENT_NAMES.test(name)) return "documentation";
    if (name.startsWith(".") || CONFIG_EXTENSIONS.has(extension) || CONFIG_NAMES.test(name))
        return "config";
    if (Object.hasOwn(LANGUAGES, extension)) return "source";
    return "other";
}

/** The first bytes of a file. */
function headOf(file) {
    const buffer = Buffer.alloc(HEAD_BYTES);
    const descriptor = openSync(file, "r");
    try {
        return buffer.subarray(0, readSync(descriptor, buffer, 0, HEAD_BYTES, 0));
    } finally {
        closeSync(descriptor);
    }
}

/** Why the plugin leaves a file out by itself, or null. */
function builtinExclusion(path, head) {
    const segments = path.split("/");
    const name = segments.pop();
    if (LOCKFILES.has(name)) return "lockfile, written by a package manager";
    if (segments.some((segment) => VENDORED.has(segment))) return "vendored third-party code";
    if (/\.min\.(?:js|css)$/.test(name)) return "minified output";
    const firstLines = head.toString("utf8").split("\n").slice(0, 5).join("\n");
    if (GENERATED_EXACT.test(firstLines) || GENERATED_STATED.test(firstLines))
        return "marked as generated in its first lines";
    return null;
}

/**
 * @param {string} root
 * @param {any} config
 * @param {string[]} scope Path prefixes; empty for the whole repository.
 * @param {{ name: string, dependencies: string[], languages?: string[] }[]} technologies The
 *   catalogue's: what a manifest or a language says about a file.
 * @returns {{ files: any[], excluded: { path: string, reason: string }[] }} Both sorted by path.
 * @throws {Problems} When a tracked file is missing from the working tree.
 */
export function buildInventory(root, config, scope, technologies) {
    const entries = trackedEntries(root);
    const inScope = entries
        .filter(({ path }) => scope.length === 0 || scope.some((prefix) => underPath(path, prefix)))
        .sort((a, b) => (a.path < b.path ? -1 : 1));
    const configured = [
        { path: artifactRoot(config), reason: "audit artifacts" },
        ...(config.exclude ?? []),
    ];
    const kept = config.include ?? [];
    const packageDirs = new Set(
        entries
            .filter(({ path }) => MANIFESTS.has(path.split("/").pop()))
            .map(({ path }) => dirname(path))
    );
    // What the manifests of each package directory name. Read like the files themselves: a
    // regular file, never through a link
    const named = new Map();
    for (const { path, mode } of entries) {
        const name = path.split("/").pop();
        if (!MANIFESTS.has(name) || mode === "120000" || !recordable(path)) continue;
        const file = join(root, path);
        const stat = lstatSync(file, { throwIfNoEntry: false });
        if (!stat?.isFile() || stat.size > MANIFEST_LIMIT) continue;
        const dir = dirname(path);
        for (const word of namedBy(name, readFileSync(file, "utf8")))
            named.set(dir, (named.get(dir) ?? new Set()).add(word));
    }
    // What the project config corrects: a technology no manifest declares, or one a manifest
    // declares for more than uses it
    const corrections = config.technologies ?? [];
    const unknown = [
        ...new Set(corrections.flatMap(({ add = [], remove = [] }) => [...add, ...remove])),
    ].filter((name) => !technologies.some((technology) => technology.name === name));
    if (unknown.length > 0)
        throw new Problems([
            `the project config's technologies name ${unknown.join(", ")}: the plugin knows ${technologies.map(({ name }) => name).join(", ")}`,
        ]);
    const technologiesIn = new Map();
    /** The technologies of a directory: what it or a directory above it declares (a workspace
     *  root may declare a dependency for all its packages). */
    const technologiesOf = (dir) => {
        if (!technologiesIn.has(dir)) {
            const own = technologies
                .filter(({ dependencies }) =>
                    dependencies.some((entry) => named.get(dir)?.has(entry.toLowerCase()))
                )
                .map(({ name }) => name);
            const above = dir === "." ? [] : technologiesOf(dirname(dir));
            technologiesIn.set(dir, [...new Set([...own, ...above])]);
        }
        return technologiesIn.get(dir);
    };
    const packageOf = (path) => {
        for (let dir = dirname(path); dir !== "."; dir = dirname(dir)) {
            if (packageDirs.has(dir)) return dir;
        }
        return ".";
    };
    const files = [];
    const excluded = [];
    const missing = [];
    for (const { path, mode } of inScope) {
        if (!recordable(path)) {
            excluded.push({
                path: encoded(path),
                reason: "a name the audit's records cannot hold (a backslash, a control character or a leading tilde; written here percent-encoded)",
            });
            continue;
        }
        const exclusion = configured.find(({ path: pattern }) => matchesPattern(path, pattern));
        if (exclusion) {
            excluded.push({ path, reason: exclusion.reason });
            continue;
        }
        // Not files with content of their own: what they point at is listed where it lives
        if (mode === "160000") {
            excluded.push({ path, reason: "git submodule" });
            continue;
        }
        if (mode === "120000") {
            excluded.push({ path, reason: "symbolic link" });
            continue;
        }
        const file = join(root, path);
        let stat;
        try {
            stat = lstatSync(file);
        } catch {
            missing.push(path);
            continue;
        }
        if (!stat.isFile()) {
            missing.push(path);
            continue;
        }
        const head = headOf(file);
        const builtin = kept.some((pattern) => matchesPattern(path, pattern))
            ? null
            : builtinExclusion(path, head);
        if (builtin) {
            excluded.push({ path, reason: builtin });
            continue;
        }
        const binary = head.includes(0);
        const language = LANGUAGES[extensionOf(path.split("/").pop())];
        const entry = {
            path,
            package: packageOf(path),
            bytes: stat.size,
            category: categoryOf(path, binary),
        };
        if (language && !binary) entry.language = language;
        const known = [
            ...technologiesOf(dirname(path)),
            ...technologies
                .filter(({ languages }) => entry.language && languages?.includes(entry.language))
                .map(({ name }) => name),
        ];
        const used = new Set(known);
        for (const { path: pattern, add = [], remove = [] } of corrections) {
            if (!matchesPattern(path, pattern)) continue;
            for (const name of add) used.add(name);
            for (const name of remove) used.delete(name);
        }
        if (used.size > 0) entry.technologies = [...used].sort();
        if (!binary && stat.size <= LINE_COUNT_LIMIT) {
            const text = stat.size <= HEAD_BYTES ? head : readFileSync(file);
            let lines = 0;
            for (const byte of text) if (byte === 10) lines += 1;
            entry.lines = lines + (text.length > 0 && text[text.length - 1] !== 10 ? 1 : 0);
        }
        files.push(entry);
    }
    if (missing.length > 0) {
        throw new Problems(
            missing.map((path) => `${path} is tracked by git but is not a file in the working tree`)
        );
    }
    return { files, excluded };
}

/** Above this many assignments an audit is larger than one plan and one session hold. */
export const LARGE_AUDIT = 30;

/**
 * @param {number} assignments
 * @returns {string | null} What to tell the operator about an audit of that many assignments.
 */
export const sizeNote = (assignments) =>
    assignments > LARGE_AUDIT
        ? `this audit has ${assignments} assignments. Above ${LARGE_AUDIT}, the findings are more than one plan can hold and one person can review: audit one application or package group at a time (give this audit up and start it with paths; the plugin's README says how)`
        : null;

/**
 * @param {string} root
 * @param {any} config
 * @returns {string[]} The `exclude`, `include` and `technologies` entries of the project
 *   config that match no file git tracks, as `<key>: <path>`: a typing error there leaves
 *   files in, or a method unassigned, without a word.
 */
export function unmatchedPatterns(root, config) {
    const paths = trackedEntries(root).map(({ path }) => path);
    const entries = [
        ...(config.exclude ?? []).map(({ path }) => ["exclude", path]),
        ...(config.include ?? []).map((path) => ["include", path]),
        ...(config.technologies ?? []).map(({ path }) => ["technologies", path]),
    ];
    return entries
        .filter(([, pattern]) => !paths.some((path) => matchesPattern(path, pattern)))
        .map(([key, pattern]) => `${key}: ${pattern}`);
}

let rules;

/**
 * @returns {string} A hash of what an inventory and its assignments are derived by, apart
 *   from the repository and the config: the method catalogue, this file's rules and the
 *   path matching. An
 *   inventory records it, so an audit that is resumed on a changed plugin of the same
 *   version says so instead of calling its own documents wrong.
 */
export function rulesHash() {
    rules ??= textHash(
        [
            join(PLUGIN_ROOT, "methods", "catalogue.json"),
            fileURLToPath(import.meta.url),
            fileURLToPath(new URL("./paths.mjs", import.meta.url)),
        ]
            .map((file) => textHash(readFileSync(file, "utf8")))
            .join("\n")
    );
    return rules;
}

let catalogue;

/**
 * @returns {Promise<any>} The plugin's method catalogue (`methods/catalogue.json`).
 * @throws {Problems} When the plugin's own catalogue is invalid.
 */
export async function loadCatalogue() {
    catalogue ??= await readArtifact(
        join(PLUGIN_ROOT, "methods", "catalogue.json"),
        "method-catalogue",
        "the plugin's methods/catalogue.json"
    );
    return catalogue;
}

/**
 * @param {any} state An audit's state.
 * @returns {Promise<any>} The catalogue as this audit applies it: all of it, or the one
 *   method of an analysis.
 * @throws {Problems} When the plugin has no such method.
 */
export async function catalogueOf(state) {
    const all = await loadCatalogue();
    if (!state.analysis) return all;
    const methods = all.methods.filter(({ name }) => name === state.analysis.method);
    if (methods.length === 0) {
        throw new Problems([
            `the plugin has no method "${state.analysis.method}" (known: ${all.methods.map(({ name }) => name).join(", ")})`,
        ]);
    }
    return { ...all, methods };
}

/**
 * @param {any} methods The catalogue.
 * @param {string} method
 * @param {{ category: string, technologies?: string[] }} file A file of the inventory.
 * @returns {boolean} True when the method has something to say about the file: it is of a
 *   category the method applies to and, for a method of one technology, of that technology.
 *   A method the catalogue does not know applies to nothing.
 */
export const appliesTo = (methods, method, file) =>
    methods.methods.some(
        ({ name, appliesTo: categories, technology }) =>
            name === method &&
            categories.includes(file.category) &&
            (!technology || (file.technologies ?? []).includes(technology))
    );

/**
 * @param {any} methods The catalogue.
 * @param {string} method
 * @returns {boolean} True when every finding of the method is report-only.
 */
export const isReportOnly = (methods, method) =>
    methods.methods.some(({ name, reportOnly }) => name === method && reportOnly === true);

/**
 * @param {any} inventory
 * @param {any} assignment
 * @param {any} methods The catalogue.
 * @returns {{ file: any, methods: string[] }[]} The files of the assignment's scope that at
 *   least one of its methods applies to, each with those methods.
 */
export function cellsOf(inventory, assignment, methods) {
    const cells = [];
    for (const file of inventory.files) {
        if (!assignment.scope.some((prefix) => underPath(file.path, prefix))) continue;
        const applicable = assignment.methods.filter((method) => appliesTo(methods, method, file));
        if (applicable.length > 0) cells.push({ file, methods: applicable });
    }
    return cells;
}

const DEFAULT_LIMITS = { maxFiles: 80, maxBytes: 300_000 };
export const DEFAULT_WAVE_SIZE = 4;

/**
 * Divides files into scopes no larger than the limits, along the directory tree: a directory
 * that fits stays whole, one that does not is divided into its subdirectories and its own
 * files, and neighbours are put together again while they fit. A scope is a list of
 * directories and single files; a directory that was divided is never named itself, so a
 * scope means exactly the files it was made from.
 *
 * @param {{ path: string, bytes: number }[]} files Sorted by path.
 * @param {{ maxFiles: number, maxBytes: number }} limits
 * @returns {string[][]} `[["."]]` when everything fits one scope.
 */
export function partition(files, { maxFiles, maxBytes }) {
    const size = (list) => list.reduce((sum, file) => sum + file.bytes, 0);
    const fits = (count, bytes) => count <= maxFiles && bytes <= maxBytes;
    if (fits(files.length, size(files))) return [["."]];
    const units = [];
    const divide = (dir, list) => {
        if (dir !== "" && fits(list.length, size(list))) {
            units.push({ scope: dir, count: list.length, bytes: size(list) });
            return;
        }
        const below = new Map();
        for (const file of list) {
            const rest = dir === "" ? file.path : file.path.slice(dir.length + 1);
            const cut = rest.indexOf("/");
            if (cut === -1) units.push({ scope: file.path, count: 1, bytes: file.bytes });
            else {
                const sub = `${dir === "" ? "" : `${dir}/`}${rest.slice(0, cut)}`;
                below.set(sub, [...(below.get(sub) ?? []), file]);
            }
        }
        for (const [sub, subList] of below) divide(sub, subList);
    };
    divide("", files);
    units.sort((a, b) => (a.scope < b.scope ? -1 : 1));
    const scopes = [];
    let current = { scope: [], count: 0, bytes: 0 };
    for (const unit of units) {
        if (current.count > 0 && !fits(current.count + unit.count, current.bytes + unit.bytes)) {
            scopes.push(current.scope);
            current = { scope: [], count: 0, bytes: 0 };
        }
        current.scope.push(unit.scope);
        current.count += unit.count;
        current.bytes += unit.bytes;
    }
    scopes.push(current.scope);
    return scopes;
}

const KINDS = [
    { kind: "quality", role: "quality-specialist", shape: "horizontal", id: "A1-quality" },
    { kind: "domain", role: "domain-specialist", shape: "vertical", id: "A2-domain" },
];

/**
 * The audit's assignments: per kind of method, the files those methods apply to, divided
 * into scopes of a size one specialist can cover. One scope gives one assignment per kind
 * (`A1-quality`, `A2-domain`); more give `A1-quality-01`, `A1-quality-02`, ... An assignment
 * lists the methods that apply to a file of its scope: a method of a technology the scope
 * does not use is nobody's work.
 *
 * @param {any} inventory
 * @param {any} methods The catalogue.
 * @param {any} config
 * @param {string} auditRel The audit directory, repository-relative.
 * @returns {any[]}
 */
export function planAssignments(inventory, methods, config, auditRel) {
    const limits = { ...DEFAULT_LIMITS, ...config.partition };
    const assignments = [];
    for (const { kind, role, shape, id } of KINDS) {
        const own = methods.methods.filter((method) => method.kind === kind);
        const relevant = inventory.files.filter((file) =>
            own.some(({ name }) => appliesTo(methods, name, file))
        );
        if (own.length === 0 || relevant.length === 0) continue;
        const scopes = partition(relevant, limits);
        const width = String(scopes.length).length < 2 ? 2 : String(scopes.length).length;
        scopes.forEach((scope, index) => {
            const assignmentId =
                scopes.length === 1 ? id : `${id}-${String(index + 1).padStart(width, "0")}`;
            assignments.push({
                id: assignmentId,
                role,
                kind: shape,
                methods: own
                    .map(({ name }) => name)
                    .filter((name) =>
                        relevant.some(
                            (file) =>
                                scope.some((prefix) => underPath(file.path, prefix)) &&
                                appliesTo(methods, name, file)
                        )
                    ),
                scope,
                artifact: `${auditRel}/discoveries/${assignmentId}.findings.json`,
            });
        });
    }
    return assignments;
}

/**
 * @param {any} methods The catalogue.
 * @param {any[]} assignments
 * @returns {string[]} The methods no assignment has: nothing in scope is theirs to judge.
 */
export const unusedMethods = (methods, assignments) =>
    methods.methods
        .map(({ name }) => name)
        .filter((name) => !assignments.some((assignment) => assignment.methods.includes(name)));

/** @returns {string} Where an assignment's file list is kept, repository-relative. */
export const fileListPath = (auditRel, assignmentId) =>
    `${auditRel}/assignments/${assignmentId}.files.txt`;

/**
 * @param {any} inventory
 * @param {any} assignment
 * @param {any} methods The catalogue.
 * @returns {string} The assignment's file list: what a specialist reads instead of the whole
 *   inventory. One line per file its methods apply to.
 */
export function fileList(inventory, assignment, methods) {
    const cells = cellsOf(inventory, assignment, methods);
    return [
        `# Assignment ${assignment.id}: ${cells.length} files to account for.`,
        "# One file per line: path, category, lines, and the methods that apply to it (tab-separated).",
        ...cells.map(
            ({ file, methods: applicable }) =>
                `${file.path}\t${file.category}\t${file.lines ?? "-"}\t${applicable.join(", ")}`
        ),
        "",
    ].join("\n");
}
