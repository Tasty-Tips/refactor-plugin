/**
 * File requests: how a work package deletes or moves a file. An implementer has Write and
 * Edit and no shell (D5), so it cannot remove or rename anything. It writes one request,
 * `<audit>/requests/<work package>.files.json` (the only file of the audit it may write), and
 * the CLI carries it out at the work package's check: every path is checked against the
 * approved paths and the places no implementer touches, the request must be the
 * implementer's own (the read log), and each file it removes or moves is logged as that
 * implementer's change. A request that does not hold changes nothing and is sent back.
 *
 * What a request can name is narrow on purpose. A source is a regular file git tracks, or
 * one this implementer wrote since the work package started: never a symbolic link, never a
 * file git ignores (deleting it would leave no trace, moving it would publish it). A target
 * is a new path git does not ignore, below no file and no link. Every operation is judged
 * before the first one runs and again, on the real file system, just before it runs. While
 * it runs the request has another name (`.files.applying.json`): only a request under that
 * name, one a run that died had begun, may find its work half done.
 */

import { existsSync, lstatSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";

import { isIgnored, trackedFiles } from "./git.mjs";
import { ignoresCase, realPath, underPath } from "./paths.mjs";
import { pathProblem } from "./plan.mjs";
import { Problems, artifactRoot, readArtifact, throughLink } from "./project.mjs";
import { appendLog, lastWriter } from "./readlog.mjs";
import { reservedProblem } from "./scope.mjs";

const ROLE = "refactoring-implementer";

/** @returns {string} Where the implementer of work package `id` writes its request. */
export const requestFile = (audit, id) => `${audit.rel}/requests/${id}.files.json`;
/** @returns {string} The request's name while the CLI carries it out. */
export const applyingRequestFile = (audit, id) => `${audit.rel}/requests/${id}.files.applying.json`;
/** @returns {string} Where the n-th request of a work package is kept once carried out. */
export const appliedRequestFile = (audit, id, n) =>
    `${audit.rel}/requests/${id}.files.applied-${n}.json`;

/** What is at a repository path: "file", "link", "directory", or null for nothing. */
function kindOf(root, rel) {
    try {
        const stat = lstatSync(join(root, rel));
        return stat.isSymbolicLink() ? "link" : stat.isDirectory() ? "directory" : "file";
    } catch {
        return null;
    }
}

/** Every directory above a repository path, nearest last: "a/b/c.txt" gives "a", "a/b". */
const ancestors = (path) =>
    path
        .split("/")
        .slice(0, -1)
        .map((_, index, parts) => parts.slice(0, index + 1).join("/"));

/**
 * The open request of a work package, judged. Nothing is changed.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {any} active The approved work package.
 * @param {import("./readlog.mjs").LogEntry[]} log
 * @returns {Promise<{ exists: boolean, resumed: boolean, problems: string[], operations: any[], commitBody?: string, author: string | null }>}
 *   `operations` are the request's, when there are no problems. `resumed` is a request a
 *   run that died had begun to carry out: only there `done` marks an operation as finished
 *   already.
 */
export async function loadRequest(context, active, log) {
    const { root, audit, config, state } = context;
    const written = requestFile(audit, active.id);
    const applying = applyingRequestFile(audit, active.id);
    const resumed = existsSync(join(root, applying));
    const rel = resumed ? applying : written;
    const none = { exists: false, resumed, problems: [], operations: [], author: null };
    if (!existsSync(join(root, rel))) return none;
    let document;
    try {
        document = await readArtifact(join(root, rel), "file-request", rel);
    } catch (error) {
        if (!(error instanceof Problems)) throw error;
        return { ...none, exists: true, problems: error.problems };
    }
    const problems = [];
    if (document.auditId !== audit.id) problems.push(`${rel}: auditId is not ${audit.id}`);
    if (document.workPackageId !== active.id)
        problems.push(`${rel}: workPackageId is not ${active.id}`);
    // The file an implementer can write is the request under its first name; the CLI alone
    // renames it
    const writer = lastWriter(log, written);
    if (writer?.role !== ROLE) {
        problems.push(
            `${rel}: must be written by the work package's implementer (the read log shows: ${writer?.role ?? "no agent"})`
        );
    }
    const fold = ignoresCase(root);
    const key = (path) => (fold ? path.toLowerCase() : path);
    const tracked = new Set(trackedFiles(root).map(key));
    const since = Date.parse(
        state.workPackages.find(({ id }) => id === active.id)?.startedAt ?? ""
    );
    const own = new Set(
        log
            .filter(
                ({ role, event, at }) =>
                    role === ROLE && event === "write" && !(Date.parse(at ?? "") < since)
            )
            .map(({ path }) => key(path))
    );
    // The request is judged as a sequence: what an earlier operation removed is gone for a
    // later one, and where it put a file something is
    const gone = new Set();
    const made = new Set();
    const kind = (path) =>
        made.has(key(path)) ? "file" : gone.has(key(path)) ? null : kindOf(root, path);
    /** Why a path is none of this work package's to remove or fill, or null. */
    const placeProblem = (path) => {
        if (path.split("/").some((segment) => segment === "" || segment === "."))
            return "is not a plain repository path";
        const refused = pathProblem(path, artifactRoot(config));
        if (refused) return refused;
        if (!active.paths.some((prefix) => underPath(path, prefix, fold)))
            return `is outside the work package's paths (${active.paths.join(", ")})`;
        const reserved = reservedProblem(context, root, path, realPath(join(root, path)));
        if (reserved) return `is among ${reserved}, which an implementer never changes`;
        // Below a file or a link there is no place: neither one that is there now, nor one
        // an earlier operation of this request put there
        const blocked = ancestors(path).find(
            (above) => made.has(key(above)) || !["directory", null].includes(kindOf(root, above))
        );
        if (blocked) return `lies below ${blocked}, which is a file or a link, not a directory`;
        if (path.includes("/") && throughLink(root, dirname(path)))
            return "is reached through a symbolic link";
        return null;
    };
    const operations = [];
    for (const [index, operation] of document.operations.entries()) {
        const { op, path, to } = operation;
        const label = `${rel}: operation ${index + 1} (${op} ${path})`;
        const mine = [];
        if ((op === "move") !== (to !== undefined))
            mine.push(
                op === "move" ? "a move names where the file goes, in `to`" : "a delete has no `to`"
            );
        const from = placeProblem(path);
        if (from) mine.push(`${path} ${from}`);
        const target = op === "move" && to !== undefined ? placeProblem(to) : null;
        if (target) mine.push(`${to} ${target}`);
        if (mine.length === 0) {
            const source = kind(path);
            const known = tracked.has(key(path));
            // Only a request a run had begun: what is already done is not done again. The
            // target of a finished move is a new file, which git does not track yet
            const done =
                resumed &&
                source === null &&
                !gone.has(key(path)) &&
                known &&
                (op === "delete" || (kind(to) === "file" && !tracked.has(key(to))));
            if (source === "directory") mine.push(`${path} is a directory: name its files`);
            else if (source === "link")
                mine.push(`${path} is a symbolic link: a request deletes and moves files only`);
            else if (source === null && !done) mine.push(`${path} does not exist`);
            else if (!done && !known && !made.has(key(path)) && isIgnored(root, path))
                mine.push(
                    `${path} is a file git ignores: a request never touches one (nothing would show that it was there)`
                );
            else if (!done && !known && !made.has(key(path)) && !own.has(key(path)))
                mine.push(
                    `${path} is not a file git tracks, and not one you wrote in this work package`
                );
            else if (op === "move" && key(path) === key(to)) mine.push("a move to the same path");
            else if (op === "move" && !done && kind(to) !== null)
                mine.push(`${to} exists already: a move never overwrites`);
            else if (op === "move" && isIgnored(root, to))
                mine.push(`${to} is a path git ignores: the file would leave the diff`);
            if (mine.length === 0) {
                gone.add(key(path));
                made.delete(key(path));
                if (op === "move") {
                    made.add(key(to));
                    gone.delete(key(to));
                }
                operations.push({ ...operation, done });
            }
        }
        problems.push(...mine.map((problem) => `${label}: ${problem}`));
    }
    return {
        exists: true,
        resumed,
        problems,
        operations: problems.length === 0 ? operations : [],
        ...(problems.length === 0 && document.commitBody
            ? { commitBody: document.commitBody.trim() }
            : {}),
        author: writer?.agent ?? null,
    };
}

/**
 * Carries out the open request of the active work package, if there is one, and sets it
 * aside. A request without operations withdraws an earlier one: it is set aside and nothing
 * else happens. The caller saves the state.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {any} active The approved, active work package.
 * @param {any} entry Its record in the state.
 * @param {import("./readlog.mjs").LogEntry[]} log
 * @returns {Promise<string[]>} What was done, one line each; empty without a request.
 * @throws {Problems} When the request does not hold: nothing is changed.
 */
export async function applyRequest(context, active, entry, log) {
    const { root, audit } = context;
    const done = [];
    // Twice at most: a request a run that died had begun, then one written since
    for (let round = 0; round < 2; round += 1) {
        const request = await loadRequest(context, active, log);
        if (!request.exists) break;
        if (request.problems.length > 0) throw new Problems(request.problems);
        const applying = join(root, applyingRequestFile(audit, active.id));
        // Under its second name from here on: no implementer can write it, and a run that
        // dies leaves the mark by which the next one knows what may be half done
        if (!request.resumed) renameSync(join(root, requestFile(audit, active.id)), applying);
        const record = (path) =>
            appendLog(audit.dir, {
                agent: request.author,
                role: ROLE,
                event: "write",
                path,
                via: "file-request",
            });
        // Judged again where it happens: nothing between the judgement and this line may
        // have put a link or a file in the way
        const refuse = (what) => {
            throw new Problems([
                `${applyingRequestFile(audit, active.id)}: ${what} since the request was judged; nothing more was deleted or moved. Run the check again`,
            ]);
        };
        const plainPlace = (path) => {
            if (path.includes("/") && throughLink(root, dirname(path)))
                refuse(`${path} is reached through a symbolic link`);
        };
        for (const { op, path, to, done: already } of request.operations) {
            if (!already) {
                plainPlace(path);
                if (kindOf(root, path) !== "file") refuse(`${path} is no longer a file`);
                if (op === "delete") rmSync(join(root, path));
                else {
                    mkdirSync(dirname(join(root, to)), { recursive: true });
                    plainPlace(to);
                    if (kindOf(root, to) !== null) refuse(`${to} exists`);
                    renameSync(join(root, path), join(root, to));
                }
            }
            // Logged also for what a run that died had done already: its line may be missing
            if (op === "move") record(to);
            record(path);
            done.push(op === "delete" ? `deleted ${path}` : `moved ${path} to ${to}`);
        }
        let n = (entry.fileRequests ?? 0) + 1;
        while (existsSync(join(root, appliedRequestFile(audit, active.id, n)))) n += 1;
        entry.fileRequests = n;
        renameSync(applying, join(root, appliedRequestFile(audit, active.id, n)));
        if (request.commitBody) {
            entry.commitBody = request.commitBody;
            done.push("recorded the text of the commit message");
        } else if (request.operations.length === 0)
            done.push("an earlier file request was withdrawn");
    }
    return done;
}
