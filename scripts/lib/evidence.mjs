/**
 * Evidence only a shell can give (D5), from a fixed catalogue of git commands started without
 * a shell. Two kinds:
 *
 * - Reconnaissance evidence, computed once for the audit and handed to every specialist:
 *   how often each file changes, which files change together, and where the code carries
 *   markers and suppressed checks.
 * - Evidence requests. A specialist has no shell; when it needs more, it names a kind from
 *   this catalogue and a subject in its findings file. Nothing of the request reaches git but
 *   a tracked path or an identifier that was checked first.
 *
 * Every result is stored as an artifact of the audit.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { git, gitSearch, trackedFiles } from "./git.mjs";
import { parseJson, writeText } from "./project.mjs";
import { validateDocument } from "./validate.mjs";

const LOG_FORMAT = ["--format=%h %ad %an: %s", "--date=short", "-n", "30"];
/** How far back the reconnaissance looks. */
const HISTORY_COMMITS = 1000;
/** A commit that touches more files than this says nothing about which belong together. */
const MAX_COMMIT_FILES = 30;
/** How many lines a reconnaissance file lists before it only counts the rest. */
const LISTED = 200;
const LISTED_MATCHES = 500;
/**
 * How many lines a piece of reconnaissance evidence lists: the fixed number for a small
 * scope, and more with the scope, so that in a large audit the files of every assignment
 * are on it (a specialist greps the file for its own paths).
 */
export const listedFor = (paths) => Math.max(LISTED, paths.size);
export const matchesFor = (paths) => Math.max(LISTED_MATCHES, 3 * paths.size);
const MATCH_TEXT = 160;
/** How many commits a co-change request looks at. */
const REQUEST_COMMITS = 100;

const MARKERS = "TODO|FIXME|HACK|XXX";
const SUPPRESSIONS = [
    "eslint-disable",
    "@ts-ignore",
    "@ts-expect-error",
    "@ts-nocheck",
    "biome-ignore",
    "type: ignore",
    "noqa",
    "pylint: disable",
    "nolint",
    "@SuppressWarnings",
    "#\\[allow\\(",
    "rubocop:disable",
    "phpcs:ignore",
    "NOSONAR",
].join("|");

/**
 * Text from the repository as one line a reader can trust: no control characters, no line
 * separators and no invisible format characters (a direction override shows other text than
 * is there).
 */
const safe = (text) => String(text).replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, " ");
/** The same, and no more than `MATCH_TEXT` characters. */
const oneLine = (text) => safe(text).trim().slice(0, MATCH_TEXT);
/** What git printed, each line made safe. */
const safeLines = (out) => out.split("\n").map(safe).join("\n").trim();
const HASH = /^[0-9a-f]{40,64}$/;

const byCountThenName = ([a, n], [b, m]) => m - n || (a < b ? -1 : 1);

/**
 * @param {string} root
 * @param {string[]} revisions What to list: a commit to walk back from, or `--no-walk` and commits.
 * @returns {string[][]} Per commit, the paths it changed.
 */
function commitFiles(root, revisions) {
    // With -z a NUL ends every path, and no path is quoted or escaped
    const out = git(root, [
        "log",
        "-z",
        "--format=%x01",
        "--name-only",
        "--no-renames",
        ...revisions,
    ]);
    return out
        .split("\u0001")
        .map((chunk) =>
            chunk
                .split("\0")
                .map((path) => path.replace(/^\n/, ""))
                .filter(Boolean)
        )
        .filter((files) => files.length > 0);
}

/**
 * The lines `git grep` found in the files of `paths` as they are at `commit`, as
 * "path:line: text". Read from the commit, not the working tree, so evidence restored after
 * source edits is the evidence of the base commit.
 */
function matches(root, args, paths, commit) {
    const out = gitSearch(root, ["grep", "-n", "-I", "-z", ...args, commit]);
    const prefix = `${commit}:`;
    const lines = [];
    // With -z a NUL follows the path and the line number, so neither is guessed at, and a
    // path with a line break in it is one path, not a second hit
    for (const [, name, number, text] of out.matchAll(/([^\0]+)\0(\d+)\0([^\n]*)\n/g)) {
        const path = name.startsWith(prefix) ? name.slice(prefix.length) : name;
        if (paths.has(path)) lines.push(`${path}:${number}: ${oneLine(text)}`);
    }
    return lines;
}

const listed = (lines, limit, none) =>
    lines.length === 0
        ? [none]
        : [
              ...lines.slice(0, limit),
              ...(lines.length > limit ? [`(${lines.length - limit} more not listed)`] : []),
          ];

/**
 * The reconnaissance evidence: per name, what it is and how it is computed. Each takes the
 * repository, the audit's base commit and the inventory's paths, and returns the file's lines.
 */
const RECONNAISSANCE_CATALOGUE = {
    "change-frequency": {
        title: `How many of the last ${HISTORY_COMMITS} commits changed each file (tab-separated: commits, path; most changed first). A file that is not listed did not change in them.`,
        lines(root, baseCommit, paths) {
            const counts = new Map();
            for (const files of commitFiles(root, ["-n", String(HISTORY_COMMITS), baseCommit])) {
                for (const path of files)
                    if (paths.has(path)) counts.set(path, (counts.get(path) ?? 0) + 1);
            }
            return listed(
                [...counts].sort(byCountThenName).map(([path, n]) => `${n}\t${path}`),
                listedFor(paths),
                "(no file of the inventory changed)"
            );
        },
    },
    "co-change": {
        title: `Pairs of files that changed in the same commit more than once, in the last ${HISTORY_COMMITS} commits (tab-separated: commits, the two paths; commits of more than ${MAX_COMMIT_FILES} files are left out).`,
        lines(root, baseCommit, paths) {
            const counts = new Map();
            for (const files of commitFiles(root, ["-n", String(HISTORY_COMMITS), baseCommit])) {
                // The size of the whole commit counts: a sweep over the repository is no
                // coupling, however few of its files the audit looks at
                if (files.length > MAX_COMMIT_FILES) continue;
                const own = files.filter((path) => paths.has(path)).sort();
                if (own.length < 2) continue;
                for (let a = 0; a < own.length; a += 1) {
                    for (let b = a + 1; b < own.length; b += 1) {
                        const pair = `${own[a]}\t${own[b]}`;
                        counts.set(pair, (counts.get(pair) ?? 0) + 1);
                    }
                }
            }
            return listed(
                [...counts]
                    .filter(([, n]) => n > 1)
                    .sort(byCountThenName)
                    .map(([pair, n]) => `${n}\t${pair}`),
                listedFor(paths),
                "(no two files changed together more than once)"
            );
        },
    },
    markers: {
        title: `Lines that carry a marker (${MARKERS.replaceAll("|", ", ")}), as path:line: text.`,
        lines: (root, baseCommit, paths) =>
            listed(
                matches(root, ["-w", "-E", "-e", MARKERS], paths, baseCommit),
                matchesFor(paths),
                "(none)"
            ),
    },
    suppressions: {
        title: "Lines that switch a check off (a linter, a type checker or an analyser directive), as path:line: text.",
        lines: (root, baseCommit, paths) =>
            listed(
                matches(root, ["-E", "-e", SUPPRESSIONS], paths, baseCommit),
                matchesFor(paths),
                "(none)"
            ),
    },
};

/** The names of the reconnaissance evidence, in the order the briefs list them. */
export const RECONNAISSANCE = Object.keys(RECONNAISSANCE_CATALOGUE);

/** @returns {string} Where a piece of reconnaissance evidence is kept, repository-relative. */
export const reconnaissanceFile = (auditRel, name) => `${auditRel}/reconnaissance/${name}.txt`;

/**
 * Computes the reconnaissance evidence for the files of the inventory and stores it.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {any} inventory
 * @param {{ onlyMissing?: boolean }} [options] With `onlyMissing`, a file that exists is left
 *   as it is.
 * @returns {string[]} The files written, repository-relative.
 */
export function writeReconnaissance(context, inventory, { onlyMissing = false } = {}) {
    const { root, audit, state } = context;
    const paths = new Set(inventory.files.map(({ path }) => path));
    return RECONNAISSANCE.flatMap((name) => {
        const { title, lines } = RECONNAISSANCE_CATALOGUE[name];
        const rel = reconnaissanceFile(audit.rel, name);
        if (onlyMissing && existsSync(join(root, rel))) return [];
        writeText(
            join(root, rel),
            [
                `# ${name} of audit ${audit.id}, at ${state.repository.baseCommit}`,
                `# ${title}`,
                ...lines(root, state.repository.baseCommit, paths),
                "",
            ].join("\n")
        );
        return [rel];
    });
}

/**
 * The requests a specialist can make: per kind, what the request must name and how it is
 * answered. `answer` returns the git commands that ran, for the record, and the result.
 */
const CATALOGUE = {
    "file-history": {
        needs: "path",
        answer(root, request) {
            const args = ["log", ...LOG_FORMAT, "--follow", "--", request.path];
            return { commands: [args], result: safeLines(git(root, args)) || "(no commits)" };
        },
    },
    "symbol-history": {
        needs: "symbol",
        answer(root, request) {
            const args = [
                "log",
                ...LOG_FORMAT,
                `-S${request.symbol}`,
                ...(request.path ? ["--", request.path] : []),
            ];
            return { commands: [args], result: safeLines(git(root, args)) || "(no commits)" };
        },
    },
    "co-change": {
        needs: "path",
        answer(root, request) {
            const find = [
                "log",
                "-z",
                "--format=%x01%H",
                "--name-only",
                "-n",
                String(REQUEST_COMMITS),
                "--follow",
                "--",
                request.path,
            ];
            // Per commit its hash and the name the file had in it: a file is not its own
            // partner under an earlier name
            const commits = [];
            const names = new Set([request.path]);
            for (const chunk of git(root, find).split("\u0001")) {
                const [hash, ...own] = chunk
                    .split("\0")
                    .map((part) => part.replace(/^\n/, ""))
                    .filter(Boolean);
                if (!hash || !HASH.test(hash)) continue;
                commits.push(hash);
                for (const name of own) names.add(name);
            }
            if (commits.length === 0) return { commands: [find], result: "(no commits)" };
            const counts = new Map();
            for (const files of commitFiles(root, ["--no-walk", ...commits])) {
                if (files.length > MAX_COMMIT_FILES) continue;
                for (const path of files)
                    if (!names.has(path)) counts.set(path, (counts.get(path) ?? 0) + 1);
            }
            return {
                commands: [
                    find,
                    ["log", "-z", "--format=%x01", "--name-only", "--no-walk", "<those commits>"],
                ],
                result: [
                    `${commits.length} commits changed ${request.path}. Files changed in the same commits (tab-separated: commits, path; commits of more than ${MAX_COMMIT_FILES} files are left out):`,
                    ...listed(
                        [...counts].sort(byCountThenName).map(([path, n]) => `${n}\t${safe(path)}`),
                        LISTED,
                        "(no other file)"
                    ),
                ].join("\n"),
            };
        },
    },
};

/** The kinds of evidence a specialist can ask for. */
export const REQUEST_KINDS = Object.keys(CATALOGUE);

/**
 * @param {string} auditRel
 * @param {string} assignmentId
 * @param {string} requestId
 * @returns {string} Where a request's result is kept, repository-relative.
 */
export const evidenceFile = (auditRel, assignmentId, requestId) =>
    `${auditRel}/evidence/${assignmentId}/${requestId}.txt`;

/**
 * @param {any} request
 * @param {Set<string>} tracked
 * @returns {string | null} Why the request cannot be served, or null.
 */
export function requestProblem(request, tracked) {
    const entry = CATALOGUE[request.kind];
    if (!request[entry.needs])
        return `evidence request ${request.id}: a ${request.kind} request names a ${entry.needs}`;
    if (request.path && !tracked.has(request.path))
        return `evidence request ${request.id}: ${request.path} is not a tracked file`;
    return null;
}

/**
 * Serves every open request of every assignment's findings file.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {any[]} assignments
 * @returns {Promise<{ served: string[], problems: string[] }>} `problems` are the requests
 *   that were answered with a refusal.
 */
export async function serveEvidence(context, assignments) {
    const { root, audit } = context;
    const tracked = new Set(trackedFiles(root));
    const served = [];
    const problems = [];
    for (const assignment of assignments) {
        const file = join(root, assignment.artifact);
        if (!existsSync(file)) continue;
        let findings;
        try {
            findings = parseJson(readFileSync(file, "utf8"));
        } catch {
            continue;
        }
        if (!(await validateDocument("findings", findings)).valid) continue;
        for (const request of findings.evidenceRequests) {
            const rel = evidenceFile(audit.rel, assignment.id, request.id);
            if (existsSync(join(root, rel))) continue;
            const problem = requestProblem(request, tracked);
            if (problem) {
                // Answered with the reason: the specialist reads it and asks again or goes on
                // without, instead of the stage waiting for an answer that cannot come
                writeText(
                    join(root, rel),
                    `evidence request ${request.id} (${request.kind}) of assignment ${assignment.id}\nrefused: ${problem}\n`
                );
                problems.push(`${assignment.artifact}: ${problem}`);
                served.push(rel);
                continue;
            }
            const { commands, result } = CATALOGUE[request.kind].answer(root, request);
            writeText(
                join(root, rel),
                `evidence request ${request.id} (${request.kind}) of assignment ${assignment.id}\nreason: ${oneLine(request.reason)}\n${commands.map((args) => `command: git ${args.join(" ")}`).join("\n")}\n\n${result}\n`
            );
            served.push(rel);
        }
    }
    return { served, problems };
}
