/**
 * Finds the audited repository, its project config and its open audit, and reads and writes
 * the audit's JSON artifacts. Every document is validated on the way in and on the way out:
 * the CLI never acts on, or leaves behind, a document its schema refuses.
 */

import {
    existsSync,
    lstatSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    renameSync,
    statSync,
    writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";

import { textHash } from "./hashing.mjs";
import { realPath, relativeInside } from "./paths.mjs";
import { PROJECT_CONFIG_PATH } from "./plugin-info.mjs";
import { STAGES, sealOf, stateProblems } from "./state.mjs";
import { validateDocument } from "./validate.mjs";

export { STAGES };

/** A refusal with its reasons, one per line. Anything else thrown is a defect. */
export class Problems extends Error {
    /** @param {string[]} problems */
    constructor(problems) {
        super(problems.join("\n"));
        this.problems = problems;
    }
}

/**
 * Where the plugin keeps what no agent may write: the approval records. Outside every
 * repository, so no project permission covers it.
 *
 * @param {string} [home]
 * @returns {string}
 */
export const stateDir = (home = homedir()) => join(home, ".claude", "refactor-plugin");

/**
 * The nearest directory at or above `start` that holds a `.git` entry (a directory in a
 * checkout, a file in a worktree); `start` itself when there is none.
 *
 * @param {string} start
 * @returns {string}
 */
export function repositoryRoot(start) {
    let dir = resolve(start);
    for (;;) {
        if (existsSync(join(dir, ".git"))) return dir;
        const parent = dirname(dir);
        if (parent === dir) return resolve(start);
        dir = parent;
    }
}

/**
 * @param {string} text A JSON document, with or without a byte order mark (some editors on
 *   Windows write one, and `JSON.parse` refuses it).
 * @returns {any}
 */
export const parseJson = (text) => JSON.parse(text.replace(/^\uFEFF/, ""));

/**
 * @param {string} file
 * @param {string} schemaName
 * @param {string} [label] How to name the file in a problem.
 * @returns {Promise<any>} The parsed, valid document.
 * @throws {Problems} When the file is missing, unreadable, not JSON or invalid.
 */
export async function readArtifact(file, schemaName, label = file) {
    if (!existsSync(file)) throw new Problems([`${label}: missing`]);
    let document;
    try {
        document = parseJson(readFileSync(file, "utf8"));
    } catch (error) {
        throw new Problems([`${label}: not valid JSON (${error.message})`]);
    }
    const { valid, errors } = await validateDocument(schemaName, document);
    if (!valid) throw new Problems(errors.map((error) => `${label}: ${error}`));
    return document;
}

const indented = (document) => JSON.stringify(document, null, 4);

/**
 * Validates, then writes through a temporary file so a killed run never leaves half a document.
 *
 * @param {string} file
 * @param {string} schemaName
 * @param {unknown} document
 * @param {(document: any) => string} [format] How the document is laid out, for one whose
 *   lines matter; it changes nothing of what the file parses to.
 */
export async function writeArtifact(file, schemaName, document, format = indented) {
    const { valid, errors } = await validateDocument(schemaName, document);
    if (!valid) {
        throw new Error(
            `[project] refusing to write an invalid ${schemaName}: ${errors.join("; ")}`
        );
    }
    writeText(file, `${format(document)}\n`);
}

/**
 * Writes through a temporary file that is then renamed: a killed run never leaves half a
 * file, and a symbolic link at `file` is replaced, never followed (a repository can commit
 * a link where the audit writes; what it points at must not be written).
 *
 * @param {string} file
 * @param {string} text
 */
export function writeText(file, text) {
    mkdirSync(dirname(file), { recursive: true });
    const temporary = `${file}.${process.pid}.tmp`;
    writeFileSync(temporary, text, { flag: "wx" });
    renameSync(temporary, file);
}

/**
 * @param {string} root
 * @param {string} rel
 * @returns {boolean} True when `rel`, or a directory on the way to it, is a symbolic link.
 */
export const throughLink = (root, rel) => realPath(join(root, rel)) !== join(realPath(root), rel);

/**
 * @param {string} dir
 * @returns {string | null} The first symbolic link under `dir`, relative to it, or null.
 */
function linkInside(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
        if (entry.isSymbolicLink())
            return relative(dir, join(entry.parentPath, entry.name)).split(sep).join("/");
    }
    return null;
}

/**
 * @typedef {object} AuditContext
 * @property {string} root The repository root.
 * @property {any} config The project config.
 * @property {string} configHash
 * @property {{ id: string, dir: string, rel: string } | null} audit The open audit: its id,
 *   its directory, and that directory relative to the root.
 * @property {any} state The open audit's state, or null.
 * @property {string} [sealLoaded] The seal of the state file as it was read.
 */

/**
 * @param {any} config
 * @returns {string} The artifact root without `./`, doubled or trailing slashes; empty when
 *   it names the repository root itself.
 */
export const artifactRoot = (config) =>
    config.artifactRoot
        .split("/")
        .filter((segment) => segment !== "" && segment !== ".")
        .join("/");

/** The practices document's name, beside the backlog. */
export const PRACTICES = "practices.md";

/**
 * Prettier's settings for the artifact root. A project's own `prettier --check .` reads the
 * audit's files too, and failed every work package on files no implementer may touch. An
 * ignore file only counts at the repository's root, which is the project's; the nearest
 * settings file counts anywhere. With these, Markdown without a format pragma is left alone
 * and JSON is judged by the way `JSON.stringify` writes it.
 */
export const FORMAT_SETTINGS = ".prettierrc";
const FORMAT_SETTINGS_TEXT = `{
    "requirePragma": true,
    "overrides": [{ "files": "*.json", "options": { "parser": "json-stringify" } }]
}
`;

/**
 * Writes the artifact root's Prettier settings, unless the project has its own there.
 *
 * @param {string} root
 * @param {any} config
 */
export function writeFormatSettings(root, config) {
    const file = join(root, artifactRoot(config), FORMAT_SETTINGS);
    if (!existsSync(file)) writeText(file, FORMAT_SETTINGS_TEXT);
}

/** A folder's name reaches prompts and documents: only one that can be an audit's id does. */
export const isAuditId = (name) => /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(name);
const NO_ID = "(a folder whose name is no audit id)";

/**
 * What the schema cannot say about a config: the artifact root must be a directory of its
 * own inside the repository. Everything under it is the audits', left out of the inventory
 * and of every "did the source change" question, so it cannot be the repository, git's
 * files or the place the config itself lives in.
 *
 * @param {string} root
 * @param {any} config
 * @returns {string[]}
 */
export function configProblems(root, config) {
    const rel = artifactRoot(config);
    const lower = rel.toLowerCase();
    if (rel === "")
        return ["artifactRoot is the repository root: name a directory of its own for the audits"];
    if (lower.split("/").includes(".git")) return ["artifactRoot is inside git's own files"];
    if (lower.split("/")[0] === ".claude")
        return [
            `artifactRoot is inside .claude, where Claude Code's own files and the project config (${PROJECT_CONFIG_PATH}) live`,
        ];
    const dir = join(root, rel);
    if (existsSync(dir) && !statSync(dir).isDirectory())
        return [`artifactRoot ${rel} is a file, not a directory`];
    try {
        if (relativeInside(realPath(root), realPath(dir), true) === null)
            return [`artifactRoot ${rel} leads outside the repository (a link)`];
        // The audit writes here, and what it writes is believed later: none of it may be
        // a link a repository committed, wherever the link leads
        if (throughLink(root, rel))
            return [`artifactRoot ${rel} is, or lies behind, a symbolic link`];
        for (const name of ["audits", "backlog.json", "backlog.md", PRACTICES, FORMAT_SETTINGS]) {
            if (throughLink(root, `${rel}/${name}`))
                return [`${rel}/${name} is a symbolic link: the audit writes there itself`];
        }
    } catch (error) {
        return [`artifactRoot ${rel} cannot be resolved (${error.message})`];
    }
    return [];
}

/**
 * @param {string} root
 * @returns {Promise<{ config: any, configHash: string } | null>} Null when the repository has
 *   no project config.
 * @throws {Problems} When the config is invalid.
 */
export async function loadConfig(root) {
    const file = join(root, PROJECT_CONFIG_PATH);
    if (!existsSync(file)) return null;
    const config = await readArtifact(file, "project-config", PROJECT_CONFIG_PATH);
    const problems = configProblems(root, config);
    if (problems.length > 0)
        throw new Problems(problems.map((problem) => `${PROJECT_CONFIG_PATH}: ${problem}`));
    return { config, configHash: textHash(JSON.stringify(config)) };
}

/**
 * @param {string} root
 * @returns {Promise<AuditContext | null>} Null when there is no project config. `audit` and
 *   `state` are null when no audit is open.
 * @throws {Problems} When the config or a state file is invalid, unsealed or inconsistent,
 *   or two audits are open.
 */
export async function loadContext(root) {
    const loaded = await loadConfig(root);
    if (!loaded) return null;
    const auditsRel = `${artifactRoot(loaded.config)}/audits`;
    const auditsDir = join(root, auditsRel);
    const open = [];
    for (const entry of existsSync(auditsDir)
        ? readdirSync(auditsDir, { withFileTypes: true })
        : []) {
        if (!entry.isDirectory()) continue;
        const rel = `${auditsRel}/${isAuditId(entry.name) ? entry.name : NO_ID}`;
        const stateFile = join(auditsDir, entry.name, "state.json");
        if (!existsSync(stateFile)) continue;
        if (!lstatSync(stateFile).isFile())
            throw new Problems([`${rel}/state.json is a symbolic link or no regular file`]);
        // A closed audit is history: it is read by nothing, so a state from an older
        // version of the plugin, or one a merge damaged, must not stop today's audit
        try {
            if (parseJson(readFileSync(stateFile, "utf8")).stage === "closed") continue;
        } catch {
            // Not JSON: reported below, as for any state file
        }
        const state = await readArtifact(stateFile, "audit-state", `${rel}/state.json`);
        const problems = stateProblems(state);
        if (state.auditId !== entry.name)
            problems.unshift(`auditId "${state.auditId}" is not the folder's name`);
        if (problems.length > 0)
            throw new Problems(problems.map((problem) => `${rel}/state.json: ${problem}`));
        // The audit writes into its folder and believes what it reads there: a link a
        // repository committed inside it would send a write, or a read, somewhere else
        const link = linkInside(join(auditsDir, entry.name));
        if (link)
            throw new Problems([`${rel}/${link} is a symbolic link: an audit's folder holds none`]);
        open.push({ audit: { id: entry.name, dir: join(auditsDir, entry.name), rel }, state });
    }
    if (open.length > 1) {
        throw new Problems([
            `more than one audit is open: ${open.map(({ audit }) => audit.id).join(", ")}`,
        ]);
    }
    return {
        root,
        ...loaded,
        audit: open[0]?.audit ?? null,
        state: open[0]?.state ?? null,
        sealLoaded: open[0]?.state.seal,
    };
}

/**
 * The closed audits of the repository, oldest first. A closed audit is history: one whose
 * state cannot be read (an older version of the plugin wrote it, a merge damaged it) is left
 * out and named, not a refusal.
 *
 * @param {string} root
 * @param {{ config: any, configHash: string }} loaded
 * @returns {Promise<{ contexts: AuditContext[], unreadable: string[] }>}
 */
export async function closedAudits(root, loaded) {
    const auditsRel = `${artifactRoot(loaded.config)}/audits`;
    const auditsDir = join(root, auditsRel);
    const contexts = [];
    const unreadable = [];
    for (const entry of existsSync(auditsDir)
        ? readdirSync(auditsDir, { withFileTypes: true })
        : []) {
        const dir = join(auditsDir, entry.name);
        if (!entry.isDirectory() || !existsSync(join(dir, "state.json"))) continue;
        let state;
        try {
            // What is read here is quoted in a document: nothing of it through a link
            if (linkInside(dir)) throw new Problems(["a symbolic link in its folder"]);
            state = await readArtifact(join(dir, "state.json"), "audit-state", entry.name);
            if (state.auditId !== entry.name || stateProblems(state).length > 0)
                throw new Problems(["a state that does not hold together"]);
        } catch (error) {
            if (!(error instanceof Problems)) throw error;
            unreadable.push(isAuditId(entry.name) ? entry.name : NO_ID);
            continue;
        }
        if (state.stage !== "closed") continue;
        const audit = { id: entry.name, dir, rel: `${auditsRel}/${entry.name}` };
        contexts.push({ root, ...loaded, audit, state });
    }
    const closedAt = ({ state }) => state.history.at(-1).at;
    contexts.sort((a, b) =>
        closedAt(a) === closedAt(b)
            ? a.audit.id < b.audit.id
                ? -1
                : 1
            : closedAt(a) < closedAt(b)
              ? -1
              : 1
    );
    return { contexts, unreadable };
}

/**
 * Seals `context.state` and writes it back to the audit's state file. Refused when the file
 * is no longer the one this command read: two commands at once (a second session on the same
 * audit) must not overwrite each other's record.
 *
 * @param {AuditContext} context
 * @throws {Problems} When the state changed on disk since it was read.
 */
export async function saveState(context) {
    const file = join(context.audit.dir, "state.json");
    if (existsSync(file)) {
        let onDisk;
        try {
            onDisk = parseJson(readFileSync(file, "utf8")).seal;
        } catch {
            onDisk = null;
        }
        if (onDisk !== context.sealLoaded) {
            throw new Problems([
                `${context.audit.rel}/state.json changed while this command ran (another session on the same audit?): nothing was written, run the command again`,
            ]);
        }
    }
    // A state this CLI would refuse to read is never written: a bug in a command stops
    // that command, not every later one
    const problems = stateProblems({ ...context.state, seal: sealOf(context.state) });
    if (problems.length > 0)
        throw new Error(
            `[project] refusing to write an inconsistent state: ${problems.join("; ")}`
        );
    context.state.seal = sealOf(context.state);
    await writeArtifact(file, "audit-state", context.state);
    context.sealLoaded = context.state.seal;
}
