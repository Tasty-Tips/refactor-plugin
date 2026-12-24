/**
 * The few git questions the plugin asks, each as one `git` process started without a shell.
 * Nothing here writes to the repository except `commitPaths`, `createBranch`, `addWorktree`,
 * `removeWorktree` and `restorePaths` (and `unstage`, which touches the index only), which only the CLI calls (never a hook). Nothing here talks to a remote:
 * the plugin never fetches, pushes or opens a pull request.
 */

import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, readlinkSync, rmSync } from "node:fs";
import { join } from "node:path";

import { textHash } from "./hashing.mjs";

const OPTIONS = {
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
};

/**
 * Optional locks off: a hook's `git status` must never hold the index while the user works.
 * Literal pathspecs: a path from a plan or a request is a path, never pathspec magic such as
 * `:(exclude)` or a glob.
 */
const environment = () => ({ ...process.env, GIT_OPTIONAL_LOCKS: "0", GIT_LITERAL_PATHSPECS: "1" });

/**
 * What a user's git config must not change in what the plugin reads: colour codes around a
 * path, signature lines between commits, a column number in a search hit.
 */
const PLAIN_OUTPUT = [
    "-c",
    "color.ui=never",
    "-c",
    "log.showSignature=false",
    "-c",
    "grep.column=false",
];

/** The git that is started: the one on the PATH until it turns out to be a launcher that cannot run. */
let executable = "git";

/**
 * On macOS `/usr/bin/git` is a launcher (xcrun) that looks the real git up and writes a cache
 * file on the way. In a sandboxed shell it can do neither and fails before git has started.
 * The developer directory's own git needs no launcher.
 *
 * @returns {string | null} That git, when there is one.
 */
export function developerGit() {
    if (process.platform !== "darwin") return null;
    const candidates = [];
    try {
        candidates.push(join(readlinkSync("/var/db/xcode_select_link"), "usr", "bin", "git"));
    } catch {
        // No developer directory selected
    }
    candidates.push(
        "/Library/Developer/CommandLineTools/usr/bin/git",
        "/Applications/Xcode.app/Contents/Developer/usr/bin/git"
    );
    return candidates.find((path) => existsSync(path)) ?? null;
}

/**
 * Starts git without a shell, in `root`.
 *
 * @param {string} root
 * @param {string[]} args
 * @returns {import("node:child_process").SpawnSyncReturns<string>}
 */
function run(root, args) {
    const start = () =>
        spawnSync(executable, [...PLAIN_OUTPUT, ...args], {
            ...OPTIONS,
            cwd: root,
            env: environment(),
        });
    const result = start();
    if (
        executable === "git" &&
        result.status !== 0 &&
        /xcrun|xcode-select/.test(String(result.stderr))
    ) {
        const direct = developerGit();
        if (direct) {
            executable = direct;
            return start();
        }
    }
    return result;
}

/**
 * @param {string} root The repository root.
 * @param {string[]} args
 * @returns {string} What git printed.
 * @throws {Error} When git could not be started or exited with an error.
 */
export function git(root, args) {
    const result = run(root, args);
    if (result.error || result.status !== 0) {
        const detail = String(result.stderr || result.error?.message || "").trim();
        throw new Error(`[git] git ${args.join(" ")} failed: ${detail}`, {
            cause: result.error,
        });
    }
    return result.stdout;
}

/**
 * A search with `git grep`, where exit code 1 means that nothing matched.
 *
 * @param {string} root
 * @param {string[]} args
 * @returns {string} What git printed; empty when nothing matched.
 * @throws {Error} When git could not be started or failed.
 */
export function gitSearch(root, args) {
    const result = run(root, args);
    if (!result.error && result.status === 1 && !String(result.stderr).trim()) return "";
    if (result.error || result.status !== 0) {
        const detail = String(result.stderr || result.error?.message || "").trim();
        throw new Error(`[git] git ${args.join(" ")} failed: ${detail}`, { cause: result.error });
    }
    return result.stdout;
}

/** @param {string} root @returns {string} */
export const headCommit = (root) => git(root, ["rev-parse", "HEAD"]).trim();

/**
 * @param {string} root
 * @returns {string | null} The checked-out branch, or null on a detached HEAD.
 */
export function currentBranch(root) {
    const result = run(root, ["symbolic-ref", "--short", "-q", "HEAD"]);
    return result.status === 0 ? result.stdout.trim() : null;
}

/** @param {string} root @returns {string[]} Every tracked file, repository-relative. */
export const trackedFiles = (root) => git(root, ["ls-files", "-z"]).split("\0").filter(Boolean);

/**
 * @param {string} root
 * @returns {{ path: string, mode: string }[]} Every tracked path once, with its mode in the
 *   index: 100644 or 100755 a file, 120000 a symbolic link, 160000 a submodule.
 */
export function trackedEntries(root) {
    const entries = new Map();
    for (const line of git(root, ["ls-files", "-s", "-z"]).split("\0")) {
        const tab = line.indexOf("\t");
        if (tab !== -1) entries.set(line.slice(tab + 1), line.slice(0, 6));
    }
    return [...entries].map(([path, mode]) => ({ path, mode }));
}

/** @param {string} root @returns {string} The version of the git that is started. */
export const gitVersion = (root) =>
    git(root, ["--version"])
        .trim()
        .replace(/^git version /, "");

/**
 * @param {string} root
 * @param {string} ref
 * @returns {string | null} The commit a ref names, or null when there is no such ref.
 */
export function resolveRef(root, ref) {
    const result = run(root, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
    return result.status === 0 ? result.stdout.trim() : null;
}

/** @returns {number} How many commits `to` has that `from` does not. */
export const commitCount = (root, from, to) =>
    Number(git(root, ["rev-list", "--count", `${from}..${to}`]).trim());

/**
 * @param {string} root
 * @returns {{ ref: string, name: string, commit: string, date: string }[]} Every local and
 *   remote-tracking branch, by name.
 */
export function branches(root) {
    return git(root, [
        "for-each-ref",
        "--sort=refname",
        "--format=%(refname)%09%(objectname)%09%(committerdate:short)",
        "refs/heads",
        "refs/remotes",
    ])
        .split("\n")
        .filter(Boolean)
        .map((line) => {
            const [ref, commit, date] = line.split("\t");
            return { ref, name: ref.replace(/^refs\/(?:heads|remotes)\//, ""), commit, date };
        })
        .filter(({ ref }) => !/^refs\/remotes\/[^/]+\/HEAD$/.test(ref));
}

/** @param {string} root @returns {Set<string>} The branches checked out in a worktree. */
export function worktreeBranches(root) {
    const result = run(root, ["worktree", "list", "--porcelain"]);
    return new Set(
        (result.status === 0 ? result.stdout : "")
            .split("\n")
            .filter((line) => line.startsWith("branch refs/heads/"))
            .map((line) => line.slice("branch refs/heads/".length))
    );
}

/**
 * Checks a commit out in a worktree of its own, on no branch. The repository's hooks do not
 * run: nothing is built or installed there.
 */
export const addWorktree = (root, path, commit) =>
    git(root, [
        "-c",
        "core.hooksPath=/dev/null",
        "worktree",
        "add",
        "--quiet",
        "--detach",
        path,
        commit,
    ]);

/** Removes a worktree `addWorktree` made, with whatever is in it; nothing when it is gone. */
export function removeWorktree(root, path) {
    run(root, ["worktree", "remove", "--force", "--force", path]);
    // A folder git no longer knows, left by a run that died. Only ever one of the plugin's own
    if (/[\\/]refactor-ahead-[0-9a-f]{12}[\\/]/.test(path))
        rmSync(path, { recursive: true, force: true });
    run(root, ["worktree", "prune"]);
}

/**
 * @param {string} root
 * @param {string} base
 * @param {string} ref
 * @returns {string[]} The paths `ref` changed since it left `base`.
 */
export const changedSince = (root, base, ref) =>
    git(root, ["diff", "--name-only", "-z", `${base}...${ref}`])
        .split("\0")
        .filter(Boolean);

/**
 * @param {string} root
 * @param {string} a
 * @param {string} b
 * @param {string[]} paths
 * @returns {boolean} True when the two commits hold the same content at every one of the paths.
 */
export function sameAt(root, a, b, paths) {
    for (let index = 0; index < paths.length; index += 500) {
        const result = run(root, [
            "diff",
            "--quiet",
            a,
            b,
            "--",
            ...paths.slice(index, index + 500),
        ]);
        if (result.status !== 0) return false;
    }
    return true;
}

/**
 * @param {string} root
 * @returns {string[]} Every path that differs from HEAD or is untracked (both names of a rename).
 */
export function changedPaths(root) {
    const fields = git(root, ["status", "--porcelain=v1", "-z", "--untracked-files=all"]).split(
        "\0"
    );
    const paths = [];
    for (let index = 0; index < fields.length; index += 1) {
        const field = fields[index];
        if (!field) continue;
        paths.push(field.slice(3));
        // A rename or copy is followed by the old name as its own field
        if (/^[RC]/.test(field) || /^.[RC]/.test(field)) paths.push(fields[(index += 1)]);
    }
    return paths;
}

/**
 * @param {string} root
 * @param {string} ancestor
 * @param {string} [descendant]
 * @returns {boolean} True when `ancestor` is `descendant` or in its history.
 */
export function isAncestor(root, ancestor, descendant = "HEAD") {
    const result = run(root, ["merge-base", "--is-ancestor", ancestor, descendant]);
    return result.status === 0;
}

/**
 * @param {string} root
 * @param {string} from
 * @param {string} [to]
 * @returns {string[]} Paths that differ between two commits.
 */
export const diffNames = (root, from, to = "HEAD") =>
    git(root, ["diff", "--name-only", "-z", from, to]).split("\0").filter(Boolean);

/** The content of an untracked file as a diff against nothing, with a hash of its bytes. */
function untrackedDiff(root, path, binary = false) {
    const file = join(root, path);
    let hash;
    try {
        hash = lstatSync(file).isSymbolicLink()
            ? textHash(`link:${readlinkSync(file)}`)
            : textHash(readFileSync(file).toString("base64"));
    } catch {
        hash = "unreadable";
    }
    // Exit status 1 is "they differ", which is always the case here
    const diff = run(root, [
        "diff",
        "--no-index",
        ...(binary ? ["--binary"] : []),
        "--",
        "/dev/null",
        path,
    ]);
    return `untracked: ${path} (sha256 ${hash})\n${diff.stdout ?? ""}`;
}

/**
 * The working tree's difference from HEAD for some paths, untracked files included with
 * their content (`--intent-to-add` would touch the index, so they are diffed against nothing).
 *
 * @param {string} root
 * @param {string[]} paths
 * @param {{ binary?: boolean }} [options] `binary`: with the content of binary files, so that
 *   the diff can be applied again (for a change that is kept and then undone).
 * @returns {string}
 */
export function workingDiff(root, paths, { binary = false } = {}) {
    const diff = git(root, ["diff", ...(binary ? ["--binary"] : []), "HEAD", "--", ...paths]);
    const untracked = git(root, [
        "ls-files",
        "--others",
        "--exclude-standard",
        "-z",
        "--",
        ...paths,
    ])
        .split("\0")
        .filter(Boolean)
        .map((path) => untrackedDiff(root, path, binary))
        .join("");
    return diff + untracked;
}

/**
 * @param {string} root
 * @returns {string | null} The directory git runs hooks from when the repository sets one.
 */
export function hooksPath(root) {
    const result = run(root, ["config", "--get", "core.hooksPath"]);
    return result.status === 0 && result.stdout.trim() ? result.stdout.trim() : null;
}

/** @param {string} root @returns {string} The subject line of HEAD's commit. */
export const headSubject = (root) => git(root, ["log", "-1", "--format=%s"]).trim();

/** @param {string} root @param {string} name */
export const createBranch = (root, name) => void git(root, ["switch", "-c", name]);

/**
 * Stages exactly `paths` and commits them. The repository's own commit hooks run.
 *
 * @param {string} root
 * @param {string[]} paths
 * @param {string} message
 * @returns {string} The new commit.
 */
export function commitPaths(root, paths, message) {
    // From a clean index for these paths: a deletion an earlier, failed attempt staged is
    // otherwise a path git no longer knows
    unstage(root, paths);
    try {
        git(root, ["add", "-A", "--", ...paths]);
        git(root, ["commit", "-m", message, "--", ...paths]);
    } catch (error) {
        // A commit the repository's hooks refused leaves nothing staged: the change is in
        // the working tree as it was checked, and the commit can be tried again
        unstage(root, paths);
        throw error;
    }
    return headCommit(root);
}

/**
 * Takes some paths out of the index (back to HEAD there); the working tree is not touched.
 *
 * @param {string} root
 * @param {string[]} paths
 */
export function unstage(root, paths) {
    if (paths.length > 0) run(root, ["reset", "-q", "--", ...paths]);
}

/**
 * @param {string} root
 * @param {string} path Repository-relative; need not exist.
 * @returns {boolean} Whether git ignores the path (a tracked file is never ignored). True
 *   also when git cannot say: the caller refuses what is ignored.
 */
export function isIgnored(root, path) {
    // `check-ignore` cannot be started with literal pathspecs, and matches the path against
    // the index as a pattern: `[id].tsx` would count as tracked when `i.tsx` is. So the index
    // is asked here, literally, and `check-ignore` for the ignore rules alone
    const tracked = run(root, ["ls-files", "-z", "--", path]);
    if (tracked.status !== 0) return true;
    if (tracked.stdout) return false;
    const result = spawnSync(
        executable,
        [...PLAIN_OUTPUT, "check-ignore", "--no-index", "-q", "--", path],
        { ...OPTIONS, cwd: root, env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" } }
    );
    return result.status !== 1;
}

/**
 * Takes the working tree back to HEAD under some paths: a changed or deleted file is
 * restored, a file HEAD does not have is removed. For a work package the operator gave up;
 * the caller keeps the change as a diff first.
 *
 * @param {string} root
 * @param {string[]} paths Files or directories, repository-relative.
 * @param {(path: string) => boolean} [mine] Which changed paths to take back; the others
 *   are left as they are.
 * @returns {string[]} The paths that were put back or removed.
 */
export function restorePaths(root, paths, mine = () => true) {
    const under = (path) =>
        paths.some(
            (prefix) => path === prefix || path.startsWith(`${prefix.replace(/\/+$/, "")}/`)
        );
    const changed = changedPaths(root).filter(under).filter(mine);
    const inHead = new Set(
        git(root, ["ls-tree", "-r", "--name-only", "-z", "HEAD"]).split("\0").filter(Boolean)
    );
    for (const path of changed) {
        if (inHead.has(path))
            git(root, ["restore", "--source=HEAD", "--staged", "--worktree", "--", path]);
        else {
            // Never staged by the plugin; taken out of the index in case something else did
            run(root, ["rm", "--cached", "--quiet", "--ignore-unmatch", "--", path]);
            rmSync(join(root, path), { force: true });
        }
    }
    return changed;
}
