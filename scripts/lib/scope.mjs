/**
 * Where an implementer's change may never land, whatever the approved work package's paths
 * say: git's own files, `.claude`, the audit's files, the plugin itself and the repository's
 * git hooks. The write guard asks this of every edit, and the CLI of every file an
 * implementer asks it to delete or move.
 */

import { resolve } from "node:path";

import { hooksPath } from "./git.mjs";
import { realPath, relativeInside, underPath } from "./paths.mjs";
import { PLUGIN_ROOT } from "./plugin-info.mjs";
import { artifactRoot } from "./project.mjs";

/** @returns {boolean} True when two paths are the same without regard to case. */
export const samePath = (a, b) => a.toLowerCase() === b.toLowerCase();

/** @returns {boolean} True when `target` is `dir` or inside it, compared without case (the safe side). */
export const within = (dir, target) =>
    samePath(dir, target) || relativeInside(dir, target, true) !== null;

/**
 * @param {import("./project.mjs").AuditContext} context
 * @param {string} root The repository root, as a real path.
 * @param {string} rel The target, repository-relative.
 * @param {string} target The target, as a real path.
 * @returns {string | null} What the target belongs to, when an implementer must not change it.
 */
export function reservedProblem(context, root, rel, target) {
    const lower = rel.toLowerCase();
    if (lower.split("/").includes(".git")) return "git's own files";
    if (underPath(lower, ".claude")) return ".claude";
    if (underPath(lower, artifactRoot(context.config).toLowerCase())) return "the audit's files";
    if (within(realPath(PLUGIN_ROOT), target)) return "the plugin's own files";
    const hooks = hooksPath(root);
    if (hooks && within(realPath(resolve(root, hooks)), target))
        return "the repository's git hooks";
    return null;
}
