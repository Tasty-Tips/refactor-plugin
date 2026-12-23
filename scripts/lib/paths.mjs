/**
 * Path comparisons for the write guards. A guard compares where a write would really land:
 * symlinks resolved, and case folded where the file system does not tell cases apart.
 */

import { lstatSync, readlinkSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

const MAX_LINKS = 40;

/**
 * The real path of a file that may not exist yet: the deepest existing ancestor is resolved
 * (symlinks, and the stored case on macOS and Windows) and the rest is appended. A link whose
 * target is missing is followed too, because a write through it creates the target.
 *
 * @param {string} path An absolute path.
 * @param {number} [links] Links followed by hand so far.
 * @returns {string}
 * @throws {Error} On a chain of links that does not end.
 */
export function realPath(path, links = 0) {
    const absolute = resolve(path);
    try {
        return realpathSync.native(absolute);
    } catch {
        let link = null;
        try {
            if (lstatSync(absolute).isSymbolicLink()) link = readlinkSync(absolute);
        } catch {
            // Nothing is there at all: the parent decides where the name would land
        }
        if (link !== null) {
            if (links >= MAX_LINKS) throw new Error(`too many symbolic links at ${absolute}`);
            return realPath(resolve(dirname(absolute), link), links + 1);
        }
        const parent = dirname(absolute);
        if (parent === absolute) return absolute;
        return join(realPath(parent, links), basename(absolute));
    }
}

/**
 * @param {string} dir An existing directory.
 * @returns {boolean} True when the file system under `dir` ignores case.
 */
export function ignoresCase(dir) {
    const swapped = dir.replace(/[a-z]/gi, (c) =>
        c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()
    );
    if (swapped === dir) return false;
    try {
        const [a, b] = [statSync(dir), statSync(swapped)];
        return a.ino === b.ino && a.dev === b.dev;
    } catch {
        return false;
    }
}

/**
 * @param {string} root A real, absolute directory.
 * @param {string} target A real, absolute path.
 * @param {boolean} fold Compare without case.
 * @returns {string | null} `target` relative to `root` with forward slashes (case as in
 *   `target`), or null when it is not inside `root`.
 */
export function relativeInside(root, target, fold) {
    const rel = fold ? relative(root.toLowerCase(), target.toLowerCase()) : relative(root, target);
    if (rel === "" || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return null;
    return (
        relative(root, target).split(sep).join("/").slice(-rel.length) || rel.split(sep).join("/")
    );
}

/**
 * @param {string} path Repository-relative, forward slashes.
 * @param {string} prefix A file, a directory (with or without a trailing slash), or "." for all.
 * @param {boolean} [fold]
 * @returns {boolean}
 */
export function underPath(path, prefix, fold = false) {
    if (prefix === "." || prefix === "./") return true;
    const [p, base] = fold ? [path.toLowerCase(), prefix.toLowerCase()] : [path, prefix];
    const dir = base.endsWith("/") ? base : `${base}/`;
    return p === base || p === dir.slice(0, -1) || p.startsWith(dir);
}

/**
 * @param {string} path Repository-relative.
 * @param {string} pattern A file, a directory, or a glob (`*` within a segment, `**` across).
 * @returns {boolean}
 */
export function matchesPattern(path, pattern) {
    if (!pattern.includes("*")) return underPath(path, pattern);
    // A run of `**/` means what one does, and each would backtrack on its own
    const source = pattern
        .replace(/(?:\*\*\/)+/g, "**/")
        .split(/(\*\*\/?|\*)/)
        .map((part) => {
            if (part === "**/") return "(?:.*/)?";
            if (part === "**") return ".*";
            if (part === "*") return "[^/]*";
            return part.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
        })
        .join("");
    return new RegExp(`^${source}(?:/.*)?$`).test(path);
}

/**
 * @param {string} path A repository-relative path as git names it.
 * @returns {boolean} True when the audit's records can hold it (the schemas'
 *   `repositoryPath`): no backslash, no control character, no leading slash, tilde or drive
 *   letter, no `..` segment.
 */
export const recordable = (path) =>
    /^(?![/~])(?![A-Za-z]:)[^\\\p{Cc}]+$/u.test(path) && !path.split("/").includes("..");
