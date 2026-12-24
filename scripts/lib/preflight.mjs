/**
 * What preflight establishes before an audit starts, beyond a clean tree and the baseline of
 * the checks: which plugin and runtime it runs on, where the branch stands against the base
 * branch, whether the programs the check commands start can be found, and which branches are
 * in flight (D8). Everything is read from the local repository: nothing is fetched, so a
 * pull request is seen only as its branch as of the last fetch.
 */

import { accessSync, constants, readFileSync, readdirSync } from "node:fs";
import { delimiter, isAbsolute, join, resolve } from "node:path";

import {
    branches,
    changedSince,
    commitCount,
    currentBranch,
    resolveRef,
    sameAt,
    worktreeBranches,
} from "./git.mjs";
import { textHash } from "./hashing.mjs";
import { recordable, underPath } from "./paths.mjs";
import { PLUGIN_ROOT } from "./plugin-info.mjs";
import { Problems } from "./project.mjs";

/**
 * Other work as it stands now, for a plan that is shown or decided.
 *
 * @returns {any[] | null} The branches in flight; null when the base branch is not here.
 */
export function inFlightNow(root, config, branch = currentBranch(root)) {
    try {
        return inFlight(root, baseBranch(root, config), [branch]).branches;
    } catch (error) {
        if (!(error instanceof Problems)) throw error;
        return null;
    }
}

/** The oldest Node.js the plugin's code runs on. */
export const MINIMUM_NODE = 22;
const MAX_BRANCHES = 200;
const MAX_AREAS = 30;
/** What the plugin runs, as against what its maintainers run on it. */
const PLUGIN_PARTS = [
    ".claude-plugin",
    "agents",
    "hooks",
    "methods",
    "schemas",
    "scripts",
    "skills",
];

/**
 * @returns {string} A hash of the plugin's own files (not its tests, evals or maintainer
 *   tools): the same for two copies of the same plugin, wherever they are installed.
 */
export function pluginFingerprint() {
    const lines = [];
    const walk = (rel) => {
        for (const entry of readdirSync(join(PLUGIN_ROOT, rel), { withFileTypes: true })) {
            const child = `${rel}/${entry.name}`;
            if (child === "scripts/dev") continue;
            if (entry.isDirectory()) walk(child);
            else if (entry.isFile())
                lines.push(
                    `${child}\t${textHash(readFileSync(join(PLUGIN_ROOT, child)).toString("base64"))}`
                );
        }
    };
    for (const part of PLUGIN_PARTS) walk(part);
    return textHash(lines.sort().join("\n"));
}

/** @throws {Problems} On a Node.js older than the plugin supports. */
export function requireNode(version = process.versions.node) {
    if (Number(version.split(".")[0]) < MINIMUM_NODE) {
        throw new Problems([
            `Node.js ${version} is too old: the plugin needs ${MINIMUM_NODE} or newer`,
        ]);
    }
}

const SHELL_WORDS = new Set(["cd", "echo", "test", "[", "export", "set", "exec", "time", "!"]);

/** The program a shell command starts first, when that can be told from its text. */
function programOf(command) {
    const word = command
        .trim()
        .split(/\s+/)
        .find((token) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(token));
    if (!word || SHELL_WORDS.has(word) || /[(){}$`'"|&;<>*?]/.test(word)) return null;
    return word;
}

function onPath(root, name, env) {
    const candidates =
        name.includes("/") || isAbsolute(name)
            ? [resolve(root, name)]
            : (env.PATH ?? "")
                  .split(delimiter)
                  .filter(Boolean)
                  .flatMap((dir) =>
                      ["", ".exe", ".cmd"].map((suffix) => join(dir, `${name}${suffix}`))
                  );
    return candidates.some((file) => {
        try {
            accessSync(file, constants.X_OK);
            return true;
        } catch {
            return false;
        }
    });
}

/**
 * @param {string} root
 * @param {any} config
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {{ name: string, available: boolean, usedBy: string[] }[]} The programs the
 *   configured check commands start, by name.
 */
export function toolsOf(root, config, env = process.env) {
    const tools = new Map();
    for (const kind of ["impacted", "full"]) {
        for (const { command } of config.checks?.[kind] ?? []) {
            const name = programOf(command);
            if (!name) continue;
            const tool = tools.get(name) ?? {
                name,
                available: onPath(root, name, env),
                usedBy: [],
            };
            if (!tool.usedBy.includes(command)) tool.usedBy.push(command);
            tools.set(name, tool);
        }
    }
    return [...tools.values()].sort((a, b) => (a.name < b.name ? -1 : 1));
}

/**
 * @param {string} root
 * @param {any} config
 * @returns {{ name: string, ref: string, commit: string }} The base branch: the local one,
 *   else the one of the remote `origin`.
 * @throws {Problems} When neither exists.
 */
export function baseBranch(root, config) {
    const name = config.baseBranch ?? "main";
    for (const ref of [`refs/heads/${name}`, `refs/remotes/origin/${name}`]) {
        const commit = resolveRef(root, ref);
        if (commit) return { name, ref, commit };
    }
    throw new Problems([
        `the base branch ${name} does not exist here: name the repository's base branch as baseBranch in the project config`,
    ]);
}

/** The directories some paths are in, two levels deep. */
function areasOf(paths) {
    const areas = new Set();
    for (const path of paths) {
        // A name the record cannot hold says nothing an operator needs here
        if (!recordable(path)) continue;
        const segments = path.split("/").slice(0, -1).slice(0, 2);
        areas.add(segments.length === 0 ? "." : segments.join("/"));
    }
    return [...areas].sort().slice(0, MAX_AREAS);
}

/**
 * The branches with commits the base branch does not have: other work that an audit's
 * changes may collide with.
 *
 * @param {string} root
 * @param {{ name: string, ref: string, commit: string }} base
 * @param {string[]} own Branch names that are the audit's own (the one it started on, the
 *   one it runs on).
 * @returns {{ branches: any[], omitted: number }} Each branch with the paths it changed
 *   since it left the base branch (`paths`, not part of the preflight record).
 */
export function inFlight(root, base, own) {
    const checkedOut = worktreeBranches(root);
    const all = branches(root).map((branch) => {
        const local = branch.ref.startsWith("refs/heads/");
        return {
            ...branch,
            local,
            short: local ? branch.name : branch.name.slice(branch.name.indexOf("/") + 1),
        };
    });
    // A branch that exists here and on a remote is one piece of work: the local one, which
    // is what the operator has. Local branches come first, the newest first within each
    const byName = new Map();
    for (const branch of [...all].sort(
        (a, b) => Number(b.local) - Number(a.local) || (a.date < b.date ? 1 : -1)
    )) {
        // The base branch and the audit's own, here or on a remote, are not other work
        if (branch.short === base.name || own.includes(branch.short)) continue;
        if (branch.commit === base.commit || byName.has(branch.short)) continue;
        byName.set(branch.short, branch);
    }
    // Each branch costs a few git calls: a repository with thousands is looked at only
    // as far as the list goes
    const candidates = [...byName.values()];
    const examined = candidates.slice(0, MAX_BRANCHES);
    const found = [];
    for (const branch of examined) {
        const { local } = branch;
        let paths;
        try {
            if (commitCount(root, base.commit, branch.commit) === 0) continue;
            paths = changedSince(root, base.commit, branch.commit);
        } catch {
            // No common history with the base branch: not a branch of this work
            continue;
        }
        found.push({
            name: branch.name,
            commit: branch.commit,
            ahead: commitCount(root, base.commit, branch.commit),
            files: paths.length,
            areas: areasOf(paths),
            worktree: local && checkedOut.has(branch.name),
            landed: paths.length === 0 || sameAt(root, base.commit, branch.commit, paths),
            lastCommit: branch.date,
            paths,
        });
    }
    return {
        branches: found.sort((a, b) => (a.name < b.name ? -1 : 1)),
        omitted: candidates.length - examined.length,
    };
}

/**
 * @param {any[]} flying The branches of `inFlight`, with their paths.
 * @param {string[]} paths The paths a work package may change.
 * @returns {{ name: string, paths: string[] }[]} The branches whose work is not on the base
 *   branch yet and that change a file the work package may change, with those files.
 */
export function collisions(flying, paths) {
    return flying
        .filter(({ landed }) => !landed)
        .map(({ name, paths: changed }) => ({
            name,
            paths: changed.filter((path) => paths.some((prefix) => underPath(path, prefix))),
        }))
        .filter(({ paths: shared }) => shared.length > 0);
}
