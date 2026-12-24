/**
 * Implementing ahead: with `parallelPackages` above 1 in the project config, several
 * implementers work at the same time, each on one approved work package in a git worktree of
 * its own (a lane). Everything after that stays one at a time and in the audit's own working
 * tree: a finished lane's files are copied there, where the repository's checks run on them,
 * a verifier judges them and they are committed, on top of every package before.
 *
 * An implementer has no shell and runs nothing, so a lane needs no installed dependencies.
 *
 * A work package is implemented ahead only when every package it depends on is committed and
 * nothing unfinished before it in the plan, and nothing that is being worked on, touches its
 * paths. So its files are the same in the lane as in the audit's tree when it lands, and
 * landing is a copy, never a merge. A lane that does not hold (an agent that died, a file
 * nobody's hook saw it write) is thrown away; after a second one the work package is
 * implemented in the audit's own tree, as without lanes.
 *
 * What the lanes' agents do is logged by the plugin's hooks in the audit's `work/` folder:
 * which agent read which lane's brief (that binds it to the lane), what it wrote, and when it
 * ended.
 */

import {
    appendFileSync,
    chmodSync,
    copyFileSync,
    existsSync,
    lstatSync,
    mkdirSync,
    readFileSync,
    rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";

import { approvalProblems, outside } from "./approval.mjs";
import { droppedPackages, readDecisions } from "./decisions.mjs";
import { addWorktree, changedPaths, headCommit, removeWorktree, sameAt } from "./git.mjs";
import { textHash } from "./hashing.mjs";
import { ignoresCase, realPath, relativeInside, underPath } from "./paths.mjs";
import { artifactRoot, saveState, throughLink } from "./project.mjs";
import { appendLog } from "./readlog.mjs";
import { requestFile } from "./requests.mjs";
import { reservedProblem } from "./scope.mjs";
import { writeWork } from "./work.mjs";

const LOG = "ahead.jsonl";
/** How often a work package is tried in a lane before it is done in the audit's own tree. */
const MAX_ATTEMPTS = 2;
/** An agent that was named to the orchestrator and has not read its brief by then never started. */
const START_MS = 5 * 60_000;
/** An agent that opened and wrote nothing for so long is not coming back. */
const IDLE_MS = 20 * 60_000;

/** @returns {number} How many work packages may be implemented side by side; 1 is no lanes. */
export const parallelOf = (config) => config.parallelPackages ?? 1;

/** @returns {string} The name of a lane's brief; reading it binds an agent to the lane. */
export const laneBrief = ({ id, attempt }) => `lane-${attempt}-${id}.md`;

/** Appends what a hook saw a lane's agent do. */
export function logLane(audit, entry) {
    if (!existsSync(join(audit.dir, "work", ".gitignore"))) writeWork(audit, LOG, "");
    appendFileSync(
        join(audit.dir, "work", LOG),
        `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`
    );
}

/** @returns {any[]} The lanes' log, oldest first; a torn line is skipped. */
function laneLog(audit) {
    const file = join(audit.dir, "work", LOG);
    if (!existsSync(file)) return [];
    return readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line) => {
            try {
                return [JSON.parse(line)];
            } catch {
                return [];
            }
        });
}

/**
 * The lane an agent works in, by the brief it read.
 *
 * @returns {{ brief: string, lane: any | null } | null} `lane` is null when the lane is gone
 *   (landed or thrown away): the agent then has nothing left to write. Null for an agent that
 *   read no lane's brief.
 */
export function laneOfAgent({ audit, state }, agent) {
    if (!agent) return null;
    const bound = laneLog(audit).find((entry) => entry.event === "bind" && entry.agent === agent);
    if (!bound) return null;
    return {
        brief: bound.brief,
        lane: (state.ahead ?? []).find((lane) => laneBrief(lane) === bound.brief) ?? null,
    };
}

/** What a hook records of one tool call of an implementer, when it belongs to a lane. */
export function recordLaneUse(context, { agent, event, target }) {
    const { audit, state } = context;
    if (!state.ahead?.length) return;
    const folder = realPath(join(audit.dir, "work"));
    const bound = laneOfAgent(context, agent);
    if (!bound) {
        const brief = basename(target);
        const own = state.ahead.find((lane) => laneBrief(lane) === brief);
        const taken = laneLog(audit).some((e) => e.event === "bind" && e.brief === brief);
        if (event === "read" && own && !taken && realPath(dirname(target)) === folder)
            logLane(audit, { event: "bind", agent, brief });
        return;
    }
    if (!bound.lane) return;
    const path = relativeInside(realPath(bound.lane.path), target, ignoresCase(bound.lane.path));
    logLane(audit, {
        event: event === "write" && path !== null ? "write" : "use",
        agent,
        brief: bound.brief,
        ...(path === null ? {} : { path }),
    });
}

/** Records that a lane's agent ended. */
export function recordLaneEnd(context, agent) {
    const bound = laneOfAgent(context, agent);
    if (bound?.lane) logLane(context.audit, { event: "end", agent, brief: bound.brief });
}

/**
 * How a lane stands: `new` (nobody named to the orchestrator), `starting`, `working`,
 * `finished`, or `lost`.
 */
function standing(lane, log, { session, now }) {
    const own = log.filter(({ brief }) => brief === laneBrief(lane));
    if (own.some(({ event }) => event === "end")) return "finished";
    if (!existsSync(lane.path)) return "lost";
    // Another session's agents ended with it
    if (session && lane.session && lane.session !== session) return "lost";
    if (own.length > 0) return now - Date.parse(own.at(-1).at) > IDLE_MS ? "lost" : "working";
    if (!lane.issuedAt) return "new";
    return now - Date.parse(lane.issuedAt) > START_MS ? "lost" : "starting";
}

const overlap = (a, b, fold) =>
    a.some((x) => b.some((y) => underPath(x, y, fold) || underPath(y, x, fold)));
/** Two work packages that cannot be worked on at the same time. */
const collide = (a, b, fold) =>
    overlap(a.paths, b.paths, fold) ||
    overlap(a.paths, b.readOnlyPaths ?? [], fold) ||
    overlap(a.readOnlyPaths ?? [], b.paths, fold);

/**
 * What the lanes allow now.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string, session?: string, now?: Date }} [options]
 * @returns {Promise<{ lanes: { lane: any, workPackage: any, standing: string }[], open: any[], here: any | null, plan: any } | null>}
 *   `open` are the work packages to begin in lanes, `here` the one to start in the audit's own
 *   tree. Null when lanes are off or the approval does not hold.
 */
export async function survey(context, { home, session, now = new Date() } = {}) {
    const { root, audit, state, config } = context;
    if (parallelOf(config) < 2 || !["implementation", "verification"].includes(state.stage))
        return null;
    const approval = await approvalProblems(context, { home });
    const { decisions, problems } = await readDecisions(context, {
        home,
        record: approval.record,
    });
    if (approval.problems.length > 0 || problems.length > 0) return null;
    const { workPackages, plan } = approval;
    const fold = ignoresCase(root);
    const dropped = droppedPackages(workPackages, decisions, state);
    const statusOf = (id) => state.workPackages.find((entry) => entry.id === id)?.status;
    const log = laneLog(audit);
    const lanes = (state.ahead ?? [])
        .filter(({ id }) => !dropped.has(id))
        .map((lane) => ({
            lane,
            workPackage: workPackages.find(({ id }) => id === lane.id),
            standing: standing(lane, log, { session, now }),
        }))
        .filter(({ workPackage }) => workPackage);
    const inLane = (id) => lanes.some(({ lane }) => lane.id === id);
    const unfinished = workPackages.filter(
        ({ id }) => !["verified", "dropped"].includes(statusOf(id)) && !dropped.has(id)
    );
    const begun = ({ id }) => id === state.activeWorkPackage || inLane(id);
    const free = (wp, others) => !others.some((other) => other !== wp && collide(wp, other, fold));
    const ready = unfinished.filter(
        (wp, index) =>
            !begun(wp) &&
            wp.dependsOn.every((id) => statusOf(id) === "verified") &&
            // Behind whatever stands before it in the plan and touches the same files, so
            // those files change in the order the plan gives
            free(wp, unfinished.slice(0, index)) &&
            free(wp, unfinished.filter(begun))
    );
    const given = new Set(state.notAhead ?? []);
    const width = parallelOf(config);
    const waiting = lanes.filter((entry) => entry.standing === "finished").length;
    const room = Math.max(0, Math.min(width - (lanes.length - waiting), 2 * width - lanes.length));
    const open = [];
    for (const wp of ready.filter(({ id }) => !given.has(id)))
        if (open.length < room && free(wp, open)) open.push(wp);
    return { lanes, open, here: ready.find(({ id }) => given.has(id)) ?? null, plan };
}

/** Removes a lane and what the next attempt must not find. */
export function discardLane(context, id) {
    const { root, audit, state } = context;
    const lane = (state.ahead ?? []).find((entry) => entry.id === id);
    if (!lane) return;
    removeWorktree(root, lane.path);
    rmSync(join(root, requestFile(audit, id)), { force: true });
    state.ahead = state.ahead.filter((entry) => entry !== lane);
}

/**
 * Replaces the lanes that were lost and begins new ones, as far as there is room.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string, session?: string, now?: Date }} [options]
 * @returns {Promise<{ begun: string[], lost: string[] }>}
 */
export async function beginAhead(context, options = {}) {
    const { root, audit, state } = context;
    const { session, now = new Date() } = options;
    const before = await survey(context, options);
    const lost = (before?.lanes ?? []).filter((entry) => entry.standing === "lost");
    for (const { lane } of lost) {
        discardLane(context, lane.id);
        // After the last attempt the work package is done in the audit's own tree
        if (lane.attempt >= MAX_ATTEMPTS) state.notAhead = [...(state.notAhead ?? []), lane.id];
    }
    if (lost.length > 0) await saveState(context);
    const tried = laneLog(audit).filter(({ event }) => event === "begin");
    const { open } = (await survey(context, options)) ?? { open: [] };
    const base = headCommit(root);
    const begun = [];
    const folder = join(
        realPath(tmpdir()),
        `refactor-ahead-${textHash(realPath(root)).slice(0, 12)}`,
        audit.id
    );
    for (const { id } of open) {
        // Under a name of its own: an earlier attempt's agent may still be about
        const attempt = tried.filter((entry) => entry.id === id).length + 1;
        logLane(audit, { event: "begin", id });
        const path = join(folder, `${id}-${attempt}`);
        try {
            removeWorktree(root, path);
            mkdirSync(folder, { recursive: true, mode: 0o700 });
            addWorktree(root, path, base);
        } catch {
            // No room or no right to write there: done in the audit's own tree, as without lanes
            removeWorktree(root, path);
            state.notAhead = [...(state.notAhead ?? []), id];
            await saveState(context);
            continue;
        }
        begun.push(id);
        state.ahead = [
            ...(state.ahead ?? []),
            {
                id,
                path,
                base,
                attempt,
                startedAt: now.toISOString(),
                ...(session ? { session } : {}),
            },
        ];
        await saveState(context);
    }
    return { begun, lost: lost.map(({ lane }) => lane.id) };
}

/**
 * Waits until a lane's agent has ended or was lost, or there is something else to do.
 *
 * @returns {Promise<string[]>} The work packages that can be taken over; empty when the time
 *   is up, which is no failure: the wait is asked for again.
 */
export async function waitForLane(context, options = {}) {
    const { patience = 9 * 60_000, pause = 2000, ...rest } = options;
    const until = Date.now() + patience;
    for (;;) {
        const now = await survey(context, { ...rest, now: new Date() });
        const finished = (now?.lanes ?? []).filter(({ standing: at }) => at === "finished");
        const busy = now?.lanes.some(({ standing: at }) => ["starting", "working"].includes(at));
        const changed = now?.lanes.some(({ standing: at }) => ["new", "lost"].includes(at));
        if (finished.length > 0 || changed || !busy || Date.now() >= until)
            return finished.map(({ lane }) => lane.id);
        await new Promise((done) => setTimeout(done, pause));
    }
}

/**
 * The first finished lane in the plan's order, made the active work package. Its files are
 * copied by `land`; the state says so first, so that a run that dies is continued.
 *
 * @returns {Promise<string | null>} The work package's id, or null when no lane has finished.
 */
export async function takeLane(context, options) {
    const { state } = context;
    const { lanes } = (await survey(context, options)) ?? { lanes: [] };
    const finished = lanes.find((entry) => entry.standing === "finished");
    if (!finished) return null;
    const { lane } = finished;
    state.ahead = state.ahead.filter((entry) => entry !== lane);
    state.workPackages.push({
        id: lane.id,
        status: "active",
        startedAt: lane.startedAt,
        landing: { path: lane.path, base: lane.base, attempt: lane.attempt },
    });
    state.activeWorkPackage = lane.id;
    await saveState(context);
    return lane.id;
}

/** Why a finished lane's change cannot be taken over, or null. */
function landingProblem(context, workPackage, landing, written) {
    const { root, config } = context;
    const fold = ignoresCase(root);
    if (!existsSync(landing.path)) return "its worktree is gone";
    if (headCommit(landing.path) !== landing.base) return "its worktree is on another commit";
    const paths = changedPaths(landing.path);
    const stray = outside(paths, workPackage.paths);
    if (stray.length > 0) return `it changed ${stray[0]}, outside its paths`;
    if (!sameAt(root, landing.base, "HEAD", workPackage.paths))
        return "its files have changed since it began";
    for (const path of paths) {
        const key = (name) => (fold ? name.toLowerCase() : name);
        if (![...written.keys()].some((name) => key(name) === key(path)))
            return `${path} changed without a recorded edit`;
        const stat = lstatSync(join(landing.path, path), { throwIfNoEntry: false });
        if (!stat?.isFile()) return `${path} is not a regular file`;
        if (
            underPath(path, artifactRoot(config)) ||
            throughLink(root, path) ||
            reservedProblem(context, root, path, realPath(join(root, path)))
        )
            return `${path} is not the implementer's to change`;
    }
    return null;
}

/**
 * Copies a lane's change into the audit's own tree. Running it again finishes what a run that
 * died had begun.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {any} workPackage The active work package.
 * @param {any} entry Its record in the state, with `landing`.
 * @returns {Promise<string | null>} Why the lane was thrown away instead; the work package is
 *   then implemented here.
 */
export async function land(context, workPackage, entry) {
    const { root, audit } = context;
    const { landing } = entry;
    const brief = laneBrief({ id: workPackage.id, attempt: landing.attempt });
    const written = new Map(
        laneLog(audit)
            .filter((line) => line.event === "write" && line.brief === brief)
            .map(({ path, agent }) => [path, agent])
    );
    const problem = landingProblem(context, workPackage, landing, written);
    if (problem) rmSync(join(root, requestFile(audit, workPackage.id)), { force: true });
    else
        for (const path of changedPaths(landing.path)) {
            const from = join(landing.path, path);
            const agent = [...written].find(
                ([name]) => name.toLowerCase() === path.toLowerCase()
            )[1];
            // The line first: a file in the tree without one would be nobody's
            appendLog(audit.dir, { agent, role: "refactoring-implementer", event: "write", path });
            mkdirSync(dirname(join(root, path)), { recursive: true });
            copyFileSync(from, join(root, path));
            chmodSync(join(root, path), lstatSync(from).mode & 0o777);
        }
    delete entry.landing;
    await saveState(context);
    removeWorktree(root, landing.path);
    return problem;
}
