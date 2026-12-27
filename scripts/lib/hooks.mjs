/**
 * What the plugin's hooks decide. Six hooks, registered in `hooks/hooks.json`:
 *
 * - `write-guard` (PreToolUse on Write, Edit, MultiEdit, NotebookEdit): nobody writes the
 *   approval records or the backlog, and nobody but the audit's own agents writes an open
 *   audit's files; a
 *   plugin agent writes only what its role and the audit's stage allow (D5), and an
 *   implementer only inside the active, approved work package (D7) and its own file request,
 *   never the audit's other files, `.claude`, `.git`, the repository's git hooks or the
 *   plugin itself. Every doubt is a
 *   denial. A session that is not a plugin agent is otherwise left alone.
 * - `search-guard` (PreToolUse on Grep, Glob): a specialist or a reviewer does not search the
 *   audit folder, where the other agents' work is.
 * - `read-allow` (PreToolUse on Read): lets agents read the plugin's own methods and schemas
 *   wherever the plugin is installed. In an autonomous audit this hook and the search guard
 *   also refuse agents what lies outside the repository: it would end in a permission prompt
 *   that nobody is there to answer.
 * - `read-log` (PostToolUse): records what each plugin agent opened, found by a search inside
 *   the audit folder, and wrote (D11).
 * - `agent-end` (SubagentStop): records that an implementer that worked ahead has ended.
 * - `approval` (UserPromptSubmit): a prompt that is exactly the approval command records the
 *   approval, or is refused with the reason; the same for the operator's two decisions on
 *   approved work, `/refactor:drop` and `/refactor:overrule`. A prompt that begins with any command of the
 *   plugin leaves a session marker, by which the CLI knows the hooks ran in that session.
 *   Any other prompt passes untouched. `/refactor:audit --autonomous --id <id> [paths]` also
 *   records the operator's grant of autonomous mode, and `/refactor:revoke <id>` ends it.
 *
 * Paths are compared as real paths: symlinks resolved (a link to a file that does not exist
 * yet included), case folded where the file system ignores it.
 */

import { existsSync, lstatSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

import { APPROVE_COMMAND, approvalProblems, approve } from "./approval.mjs";
import { laneOfAgent, recordLaneEnd, recordLaneUse } from "./ahead.mjs";
import { failuresOf, packageDecisionFile, planDecisionFile } from "./delegation.mjs";
import {
    REVOKE_COMMAND,
    asksForAutonomy,
    giveGrant,
    grantOf,
    parseGrant,
    revokeGrant,
} from "./grants.mjs";
import { DECISION_COMMAND, WHOLE_PLAN, decide, declinePlan } from "./decisions.mjs";
import { backlogPath } from "./backlog.mjs";
import { ignoresCase, realPath, relativeInside, underPath } from "./paths.mjs";
import { PLUGIN_ROOT, PROJECT_CONFIG_PATH, pluginName } from "./plugin-info.mjs";
import {
    Problems,
    artifactRoot,
    loadConfig,
    loadContext,
    readArtifact,
    repositoryRoot,
    stateDir,
} from "./project.mjs";
import { appendLog } from "./readlog.mjs";
import { requestFile } from "./requests.mjs";
import { reservedProblem, samePath, within } from "./scope.mjs";
import { markSession } from "./session.mjs";
import { packageEntry } from "./stages.mjs";

const AGENT_PREFIX = `${pluginName()}:`;
/** How every command of the plugin begins when the operator types it. */
const COMMAND_PREFIX = `/${pluginName()}:`;
const ROLES = new Set([
    "quality-specialist",
    "domain-specialist",
    "findings-reviewer",
    "refactoring-architect",
    "refactoring-implementer",
    "refactoring-verifier",
    "refactoring-decider",
]);
/** The roles whose worth is an independent view: they do not search the audit folder. */
const INDEPENDENT = new Set(["quality-specialist", "domain-specialist", "findings-reviewer"]);
const WRITE_TOOLS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);
const SEARCH_TOOLS = new Set(["Grep", "Glob"]);

const decision = (permissionDecision, reason) => ({
    hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision,
        permissionDecisionReason: reason,
    },
});
/** @param {string} reason @returns {object} A PreToolUse denial. */
export const deny = (reason) => decision("deny", reason);
const allow = (reason) => decision("allow", reason);

/**
 * Who makes the call.
 *
 * @returns {{ type: string, role: string | null, foreign: boolean }} `role` is set for an
 *   agent of this plugin. `foreign` marks an agent that carries one of this plugin's role
 *   names under another plugin's name (a copy installed under a new name): it gets nothing.
 */
function agentOf(input) {
    const type = typeof input.agent_type === "string" ? input.agent_type : "";
    if (type.startsWith(AGENT_PREFIX)) {
        return { type, role: type.slice(AGENT_PREFIX.length), foreign: false };
    }
    const name = type.includes(":") ? type.slice(type.lastIndexOf(":") + 1) : "";
    return { type, role: null, foreign: ROLES.has(name) };
}

/** The repository the session works in, as a real path. */
const projectRoot = (input, env) =>
    realPath(repositoryRoot(env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd()));

/** The file a tool call names, as a real path; null when it names none. */
function targetOf(input) {
    const path = input.tool_input?.file_path ?? input.tool_input?.notebook_path;
    if (typeof path !== "string" || path === "") return null;
    return realPath(resolve(input.cwd || process.cwd(), path));
}

/**
 * What a read-only role may write at the audit's current stage.
 *
 * @returns {Promise<{ stage: string, paths: string[] }>}
 */
async function artifactScope(role, context, { home } = {}) {
    const { audit, state } = context;
    if (INDEPENDENT.has(role)) {
        const { assignments } = await readArtifact(
            join(audit.dir, "assignments.json"),
            "assignments",
            "assignments.json"
        );
        if (role === "findings-reviewer") {
            return {
                stage: "review",
                paths: assignments.map(({ id }) => `${audit.rel}/reviews/${id}.review.json`),
            };
        }
        // Only a findings file where findings files live: the path assignments.json names is
        // not taken on trust
        return {
            stage: "discovery",
            paths: assignments
                .filter(
                    (a) =>
                        a.role === role &&
                        a.artifact === `${audit.rel}/discoveries/${a.id}.findings.json`
                )
                .map((a) => a.artifact),
        };
    }
    if (role === "refactoring-architect")
        return { stage: "consolidation", paths: [`${audit.rel}/plan.json`] };
    if (role === "refactoring-verifier") {
        const active = state.activeWorkPackage;
        return {
            stage: "verification",
            paths: active ? [`${audit.rel}/verifications/${active}.verification.json`] : [],
        };
    }
    if (role === "refactoring-decider") {
        // Without the operator's grant nobody decides in their place
        const grant = await grantOf(context, { home });
        if (!grant.holds)
            throw new Problems([
                "the operator granted this audit no autonomous mode that holds: the decision is the operator's",
            ]);
        const entry = state.activeWorkPackage && packageEntry(state, state.activeWorkPackage);
        if (state.stage === "approval")
            return { stage: "approval", paths: [planDecisionFile(audit)] };
        return {
            stage: "implementation",
            paths:
                entry?.failedBy === "verification"
                    ? [packageDecisionFile(audit, entry.id, failuresOf(entry))]
                    : [],
        };
    }
    throw new Problems([`${AGENT_PREFIX}${role} is not a role that writes`]);
}

/**
 * What a session does not write whatever the project config says now: a backlog beside an
 * `audits` folder, and a file in an audit's folder whose state is not closed. The config is a
 * file a session can edit: one that is broken, or that names another artifact root, must not
 * open what the config named before.
 *
 * @param {string | undefined} root The repository, as a real path.
 * @param {string} target The file, as a real path.
 * @param {string} why What is the matter with the config, for the message.
 */
function byName(root, target, why) {
    if (!root || !existsSync(join(root, PROJECT_CONFIG_PATH))) return null;
    if (relativeInside(root, target, ignoresCase(root)) === null) return null;
    const name = basename(target).toLowerCase();
    const backlog =
        (name === "backlog.json" || name === "backlog.md") &&
        existsSync(join(dirname(target), "audits"));
    let audit = false;
    for (let dir = dirname(target); within(root, dir) && !samePath(dir, root); dir = dirname(dir)) {
        const state = join(dir, "state.json");
        if (basename(dirname(dir)).toLowerCase() !== "audits" || !existsSync(state)) continue;
        try {
            audit ||= JSON.parse(readFileSync(state, "utf8")).stage !== "closed";
        } catch {
            // A state that cannot be read is treated as open
            audit = true;
        }
    }
    return backlog || audit
        ? deny(
              `REFACTOR-PROTECTED: ${why}, so a backlog beside an audits folder and the files of an audit that is not closed are not written by a session until the config is put right`
          )
        : null;
}

/**
 * A session that is not a plugin agent: left alone, except that it does not write an open
 * audit's files or the backlog with a tool. Those are evidence of who did what and what was
 * decided; the audit's agents and the CLI write them.
 */
async function sessionGuard(input, env, target) {
    let root;
    let rel;
    let fold;
    try {
        root = projectRoot(input, env);
        const loaded = await loadConfig(root);
        if (!loaded) return null;
        fold = ignoresCase(root);
        rel = relativeInside(root, target, fold);
        if (rel === null) return null;
        // The backlog is what the next audit's planning is told of earlier decisions: the
        // CLI folds each audit into it at the close and records what was fixed outside one
        // (backlog resolve), and nothing else writes it
        const backlog = backlogPath(loaded.config);
        const same = (path) => (fold ? samePath(path, rel) : path === rel);
        if (same(backlog) || same(backlog.replace(/\.json$/, ".md"))) {
            return deny(
                "REFACTOR-PROTECTED: the backlog is written by the plugin's CLI (when an audit closes, or with its command backlog resolve), not with a session's tools"
            );
        }
        // Outside what the config names now: what it named before it was edited is still
        // protected by its name
        if (!underPath(rel, `${artifactRoot(loaded.config)}/audits`, fold)) {
            return byName(
                root,
                target,
                `${PROJECT_CONFIG_PATH} names another artifact root than this file's`
            );
        }
    } catch {
        // A project config that is there and cannot be used (the CLI refuses then too)
        return byName(root, target, `${PROJECT_CONFIG_PATH} is invalid`);
    }
    try {
        const context = await loadContext(root);
        if (!context.audit || !underPath(rel, context.audit.rel, fold)) return null;
    } catch {
        // An audit folder whose state cannot be read is treated as open
    }
    return deny(
        "REFACTOR-PROTECTED: an open audit's files are written by its agents and by the plugin's CLI, not by the session"
    );
}

/**
 * @param {any} input The hook input.
 * @param {NodeJS.ProcessEnv} env
 * @param {{ home?: string }} [options]
 * @returns {Promise<object | null>} A denial, an allowance, or null to leave the call alone.
 */
export async function writeGuard(input, env, { home } = {}) {
    if (!WRITE_TOOLS.has(input.tool_name)) return null;
    const agent = agentOf(input);
    const target = targetOf(input);
    if (target === null) {
        return agent.role !== null || agent.foreign
            ? deny("REFACTOR-WRITE-SCOPE: the call names no file")
            : null;
    }

    if (within(realPath(stateDir(home)), target)) {
        return deny(
            "REFACTOR-PROTECTED: approval records are written only when the operator types /refactor:approve <digest>"
        );
    }
    if (agent.foreign) {
        return deny(
            `REFACTOR-WRITE-SCOPE: ${agent.type} carries a role of the ${pluginName()} plugin under another name; it writes nothing`
        );
    }
    if (agent.role === null) return sessionGuard(input, env, target);

    const { role, type } = agent;
    try {
        const root = projectRoot(input, env);
        const context = await loadContext(root);
        if (!context?.audit)
            return deny(`REFACTOR-WRITE-SCOPE: no audit is open, so ${type} writes nothing`);
        const fold = ignoresCase(root);
        const rel = relativeInside(root, target, fold);
        const { state } = context;
        const ahead = role === "refactoring-implementer" && laneOfAgent(context, input.agent_id);
        if (rel === null && !ahead)
            return deny(
                `REFACTOR-WRITE-SCOPE: ${type} writes nothing outside the repository${state.ahead?.some(({ path }) => within(path, target)) ? " before it has read its brief" : ""}`
            );

        if (role === "refactoring-implementer") {
            if (ahead) return await laneGuard(context, ahead, { type, target, rel, home });
            if (state.stage !== "implementation") {
                return deny(
                    `REFACTOR-APPROVAL-GATE: the audit is at stage ${state.stage}; an implementer edits only during implementation, after the operator's approval`
                );
            }
            const approval = await approvalProblems(context, { home });
            if (approval.problems.length > 0)
                return deny(`REFACTOR-APPROVAL-GATE: ${approval.problems.join("; ")}`);
            const active = approval.workPackages.find(({ id }) => id === state.activeWorkPackage);
            if (!active) {
                return deny(
                    `REFACTOR-APPROVAL-GATE: work package ${state.activeWorkPackage ?? "(none)"} is not an approved, active work package`
                );
            }
            if (packageEntry(state, active.id)?.status !== "active") {
                return deny(
                    `REFACTOR-APPROVAL-GATE: work package ${active.id} is already checked; it takes no more edits`
                );
            }
            // The one file of the audit an implementer writes: its request to have files
            // deleted or moved, which it cannot do itself
            const request = requestFile(context.audit, active.id);
            if (fold ? samePath(request, rel) : request === rel)
                return allow(`REFACTOR-ARTIFACT: ${type} writes its file request`);
            const reserved = reservedProblem(context, root, rel, target);
            if (reserved) {
                return deny(`REFACTOR-WRITE-SCOPE: an implementer never writes ${reserved}`);
            }
            if (!active.paths.some((prefix) => underPath(rel, prefix, fold))) {
                return deny(
                    `REFACTOR-WRITE-SCOPE: work package ${active.id} may change only ${active.paths.join(", ")}`
                );
            }
            // Inside the approved scope: the session's own permission rules decide, as for any edit
            return null;
        }

        const scope = await artifactScope(role, context, { home });
        if (state.stage !== scope.stage) {
            return deny(
                `REFACTOR-WRITE-SCOPE: ${type} writes only during ${scope.stage}; the audit is at ${state.stage}`
            );
        }
        const same = (path) => (fold ? samePath(path, rel) : path === rel);
        if (!scope.paths.some(same) || !underPath(rel, context.audit.rel, fold)) {
            return deny(
                `REFACTOR-WRITE-SCOPE: ${type} may write only its own artifact (${scope.paths.join(" or ") || "none at this point"})`
            );
        }
        return allow(`REFACTOR-ARTIFACT: ${type} writes its own artifact`);
    } catch (error) {
        return deny(`REFACTOR-GUARD-ERROR: ${error.message.split("\n")[0]}`);
    }
}

/**
 * An implementer that works ahead (`ahead.mjs`) writes in its own worktree, inside the approved
 * paths of its own work package, and its own file request. Nothing in the audit's tree, where
 * another work package is being checked, and nothing in another lane.
 */
async function laneGuard(context, { brief, lane }, { type, target, rel, home }) {
    if (!lane)
        return deny(
            `REFACTOR-WRITE-SCOPE: the work ${brief} asked for was taken over or given up; ${type} writes nothing more`
        );
    if (!["implementation", "verification"].includes(context.state.stage))
        return deny(`REFACTOR-APPROVAL-GATE: the audit is at stage ${context.state.stage}`);
    const approval = await approvalProblems(context, { home });
    if (approval.problems.length > 0)
        return deny(`REFACTOR-APPROVAL-GATE: ${approval.problems.join("; ")}`);
    const own = approval.workPackages.find(({ id }) => id === lane.id);
    if (!own) return deny(`REFACTOR-APPROVAL-GATE: work package ${lane.id} is not approved`);
    const root = realPath(lane.path);
    const fold = ignoresCase(root);
    if (rel !== null) {
        const request = requestFile(context.audit, lane.id);
        return (fold ? samePath(request, rel) : request === rel)
            ? allow(`REFACTOR-ARTIFACT: ${type} writes its file request`)
            : deny(
                  `REFACTOR-WRITE-SCOPE: work package ${lane.id} is implemented in ${lane.path}: edit the file there`
              );
    }
    const path = relativeInside(root, target, fold);
    if (path === null)
        return deny(`REFACTOR-WRITE-SCOPE: ${type} writes only in its own worktree, ${lane.path}`);
    const reserved = reservedProblem(context, root, path, target);
    if (reserved) return deny(`REFACTOR-WRITE-SCOPE: an implementer never writes ${reserved}`);
    if (!own.paths.some((prefix) => underPath(path, prefix, fold)))
        return deny(
            `REFACTOR-WRITE-SCOPE: work package ${lane.id} may change only ${own.paths.join(", ")}`
        );
    // The worktree is the plugin's own and outside the project folder: without this every edit
    // would ask. The operator approved these paths, and nothing here is in their tree yet
    return allow(`REFACTOR-AHEAD: inside work package ${lane.id}, in its own worktree`);
}

/**
 * What an implementer that works ahead may open: its own worktree without a prompt, the
 * audit's files as every implementer, and not the audit's tree, which holds other work.
 *
 * @returns {object | null | undefined} Undefined when the agent works in no lane.
 */
function laneRead(context, agentId, target) {
    const bound = laneOfAgent(context, agentId);
    if (!bound) return undefined;
    if (bound.lane && within(realPath(bound.lane.path), target))
        return allow("REFACTOR-AHEAD: the agent's own worktree");
    const root = realPath(context.root);
    if (!within(root, target) || within(realPath(context.audit.dir), target)) return undefined;
    return deny(
        bound.lane
            ? `REFACTOR-SCOPE: other work is under way in ${context.root}. Your work package is implemented in ${bound.lane.path}: name that path`
            : "REFACTOR-SCOPE: this work package was taken over or given up: end here"
    );
}

/**
 * @param {string} segment One path segment of a glob.
 * @returns {RegExp} What it matches, without regard to case: `*` and `?` within the segment,
 *   a class as written, a brace as its alternatives. A segment that cannot be read as a
 *   pattern matches everything (the safe side for a guard).
 */
function segmentPattern(segment) {
    const source = segment
        .split(/(\*+|\?|\[[^\]]*\]|\{[^}]*\})/)
        .map((part) => {
            if (/^\*+$/.test(part)) return ".*";
            if (part === "?") return ".";
            if (/^\[.*\]$/.test(part)) return part.replace(/^\[!/, "[^");
            if (/^\{.*\}$/.test(part))
                return `(?:${part
                    .slice(1, -1)
                    .split(",")
                    .map((option) => option.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
                    .join("|")})`;
            return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        })
        .join("");
    try {
        return new RegExp(`^${source}$`, "i");
    } catch {
        return /^/;
    }
}

/**
 * @returns {Promise<object | null>} A denial when a specialist or a reviewer searches inside
 *   the audit folder (a Grep of one file of its reconnaissance evidence apart); null
 *   otherwise. A search from further up is not refused: the audit folder holds an ignore file, and what a search returns from it is logged as opened.
 */
export async function searchGuard(input, env, { home } = {}) {
    if (!SEARCH_TOOLS.has(input.tool_name)) return null;
    const agent = agentOf(input);
    if (agent.role === null) return null;
    try {
        const context = await loadContext(projectRoot(input, env));
        if (!context?.audit) return null;
        const { path: searched, pattern } = input.tool_input ?? {};
        const literal = input.tool_name === "Glob" ? String(pattern ?? "").split(/[*?[{]/)[0] : "";
        const ahead = laneRead(
            context,
            input.agent_id,
            realPath(
                resolve(
                    input.cwd || process.cwd(),
                    String(searched || "."),
                    literal.slice(0, literal.lastIndexOf("/") + 1)
                )
            )
        );
        if (ahead) return ahead;
        const outside = await outsideRepository(input, context, { home });
        if (outside) return outside;
        if (!INDEPENDENT.has(agent.role)) return null;
        const base = input.tool_input?.path;
        const start = realPath(
            resolve(input.cwd || process.cwd(), typeof base === "string" && base ? base : ".")
        );
        // Where a Glob's pattern can match: the folder named before its first wildcard, from
        // the folder the search starts in. One inside the artifact root (which holds audits
        // and nothing a specialist judges) lists the other agents' files as surely as a
        // pattern that spells the audit's folder out: `<artifact root>/audits/*/discoveries/*`
        const artifacts = realPath(join(context.root, artifactRoot(context.config)));
        const fold = ignoresCase(context.root);
        const rootSegments = (relativeInside(realPath(context.root), artifacts, fold) ?? "")
            .split("/")
            .filter(Boolean);
        const reaches = (value) => {
            const pattern = value.replace(/^!/, "");
            const literal = pattern.split(/[*?[{]/)[0];
            const fixed = realPath(resolve(start, literal.slice(0, literal.lastIndexOf("/") + 1)));
            if (fixed === artifacts || within(artifacts, fixed)) return true;
            // The same folders named with a brace, a class or a wildcard beside letters:
            // `docs/{refactoring,x}/audits/*`, `docs/refactorin[g]/**`, `d*/refactoring/**`.
            // Each folder of the artifact root is matched by its own segment of the pattern,
            // and each of those segments spells part of the name out
            const from = relativeInside(realPath(context.root), fixed, fold);
            if (from === null && fixed !== realPath(context.root)) return false;
            const segments = [
                ...(from ?? "").split("/").filter(Boolean),
                ...pattern.slice(literal.lastIndexOf("/") + 1).split("/"),
            ].filter((segment) => segment !== "" && segment !== ".");
            return (
                rootSegments.length > 0 &&
                segments.length > rootSegments.length &&
                rootSegments.every(
                    (name, index) =>
                        /[A-Za-z0-9]/.test(segments[index].replace(/\*+/g, "")) &&
                        segmentPattern(segments[index]).test(name)
                )
            );
        };
        // A Glob's pattern, and the glob that limits a Grep (which overrides the audit
        // folder's ignore file); a Grep's own pattern is a regular expression for content
        const named = [
            input.tool_name === "Glob" ? input.tool_input?.pattern : undefined,
            input.tool_input?.glob,
        ]
            .filter((value) => typeof value === "string")
            .some(
                (value) =>
                    value.toLowerCase().includes(context.audit.rel.toLowerCase()) || reaches(value)
            );
        // The reconnaissance evidence is computed for every agent alike and holds nobody's
        // judgement: a Grep of one of its files for one's own paths gives nothing away. Only
        // a file named by its path: a search of the folder would be silenced by the audit's
        // ignore file, and a Glob has a pattern that can leave the folder
        const shared = join(realPath(context.audit.dir), "reconnaissance");
        if (
            input.tool_name === "Grep" &&
            within(shared, start) &&
            start !== shared &&
            lstatSync(start, { throwIfNoEntry: false })?.isFile()
        )
            return null;
        if (within(artifacts, start) || start === artifacts || named) {
            return deny(
                `REFACTOR-INDEPENDENCE: ${agent.type} does not search the audit folder; open the files your brief names with Read (a Grep of one reconnaissance file, named by its path, is allowed)`
            );
        }
        return null;
    } catch (error) {
        return deny(`REFACTOR-GUARD-ERROR: ${error.message.split("\n")[0]}`);
    }
}

/**
 * In an autonomous audit, the refusal of a read or a search outside the repository.
 *
 * @returns {Promise<object | null>} Null when the call stays inside, or without a grant.
 */
async function outsideRepository(input, context, { home } = {}) {
    const { path, file_path: file, pattern } = input.tool_input ?? {};
    const from = resolve(input.cwd || process.cwd(), String(file ?? path ?? "."));
    // Where a Glob starts: the folder its pattern names before the first wildcard
    const literal = input.tool_name === "Glob" ? String(pattern ?? "").split(/[*?[{]/)[0] : "";
    const target = realPath(resolve(from, literal.slice(0, literal.lastIndexOf("/") + 1)));
    const root = realPath(context.root);
    if (target === root || relativeInside(root, target, ignoresCase(root)) !== null) return null;
    // Claude Code keeps a long tool result in a file of its own and names it to the agent
    if (/[\\/]tool-results[\\/]/.test(target)) return null;
    if (!(await grantOf(context, { home })).holds) return null;
    return deny(
        `REFACTOR-SCOPE: this audit runs without a person, and nothing outside the repository (${context.root}) is part of it: name a path inside it`
    );
}

/** @returns {object | null} An allowance for a Read of the plugin's own reference files. */
export async function readAllow(input, env = process.env, { home } = {}) {
    if (input.tool_name !== "Read") return null;
    const target = targetOf(input);
    if (target === null) return null;
    const root = realPath(PLUGIN_ROOT);
    const fold = ignoresCase(root);
    const inside = ["methods", "schemas"].some(
        (dir) => relativeInside(join(root, dir), target, fold) !== null
    );
    if (inside) return allow("REFACTOR-REFERENCE: the plugin's own reference file");
    if (agentOf(input).role === null) return null;
    const context = await loadContext(projectRoot(input, env));
    if (!context?.audit) return null;
    return laneRead(context, input.agent_id, target) ?? outsideRepository(input, context, { home });
}

/**
 * The audit's files a search result mentions, repository-relative. A result names a file
 * from wherever the search started (the repository, a folder inside it, a link to the
 * artifact root) and with either slash: what counts is `audits/<this audit>/` in the path.
 */
function auditFilesIn(response, auditRel) {
    const text = (typeof response === "string" ? response : JSON.stringify(response ?? ""))
        .replaceAll("\\\\", "/")
        .replaceAll("\\", "/");
    const tail = auditRel.split("/").slice(-2).join("/");
    const escaped = tail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const found = new Set();
    for (const match of text.matchAll(new RegExp(`${escaped}/[A-Za-z0-9_./-]+`, "gi"))) {
        found.add(auditRel + match[0].slice(tail.length).replace(/[./]+$/, ""));
    }
    return [...found];
}

/**
 * Appends what a plugin agent opened, found by a Grep in the audit folder, or wrote to the
 * open audit's read log. Never blocks.
 */
export async function readLog(input, env) {
    const { type, role } = agentOf(input);
    if (role === null) return null;
    const tool = input.tool_name;
    // A Glob lists names: it shows that a file exists, which every brief says anyway, and
    // nothing of what is in it. A Grep shows content, or that a file holds a word
    if (tool === "Glob") return null;
    const search = SEARCH_TOOLS.has(tool);
    const event = tool === "Read" || search ? "read" : WRITE_TOOLS.has(tool) ? "write" : null;
    if (!event) return null;
    const root = projectRoot(input, env);
    const context = await loadContext(root);
    if (!context?.audit) return null;
    if (role === "refactoring-implementer" && !search && targetOf(input) !== null)
        recordLaneUse(context, { agent: input.agent_id, event, target: targetOf(input) });
    let paths;
    if (search) paths = auditFilesIn(input.tool_response, context.audit.rel);
    else {
        const target = targetOf(input);
        const rel = target === null ? null : relativeInside(root, target, ignoresCase(root));
        paths = rel === null ? [] : [rel];
    }
    for (const path of paths) {
        appendLog(context.audit.dir, {
            agent: String(input.agent_id ?? "unknown"),
            role: type.slice(AGENT_PREFIX.length),
            event,
            path,
        });
    }
    return null;
}

/** An agent of the plugin ended: a lane's implementer is then done with its work package. */
export async function agentEnd(input, env) {
    if (agentOf(input).role !== "refactoring-implementer") return null;
    const context = await loadContext(projectRoot(input, env));
    if (context?.audit) recordLaneEnd(context, input.agent_id);
    return null;
}

const block = (reason) => ({
    decision: "block",
    reason: `refactor plugin: nothing was approved. ${reason}`,
});

const DECISIONS = ["drop", "overrule"];
const refuse = (reason) => ({
    decision: "block",
    reason: `refactor plugin: nothing was decided. ${reason}`,
});

/** Records a typed /refactor:drop or /refactor:overrule, or blocks the prompt with the reason. */
async function recordDecision(input, env, prompt, home) {
    const match = DECISION_COMMAND.exec(prompt);
    if (!match)
        return refuse(
            "The command is exactly /refactor:drop or /refactor:overrule, then the work package's id, then your reason, on one line."
        );
    const [, kind, id, reason] = match;
    try {
        const context = await loadContext(projectRoot(input, env));
        if (!context) return refuse("This repository has no project config.");
        // At the approval gate there is no work package to give up: the plan as a whole
        if (kind === "drop" && id === WHOLE_PLAN && context.state?.stage === "approval") {
            await declinePlan(context, reason, { home });
            const said = `the plan of audit ${context.audit.id} is declined as a whole. Nothing is approved and no source changes; the audit closes with its findings in the backlog`;
            return {
                systemMessage: `refactor: ${said}.`,
                hookSpecificOutput: {
                    hookEventName: "UserPromptSubmit",
                    additionalContext: `REFACTOR-DECISION-RECORDED: ${said}. /refactor:audit carries it out.`,
                },
            };
        }
        const { decision: made, dropped } = await decide(context, kind, id, reason, {
            home,
            sessionId: input.session_id,
        });
        const said =
            kind === "drop"
                ? `work package ${dropped.join(", ")} of audit ${context.audit.id} ${dropped.length > 1 ? "are" : "is"} given up${dropped.length > 1 ? ` (${dropped.slice(1).join(", ")} ${dropped.length > 2 ? "depend" : "depends"} on ${id})` : ""}. Nothing that was committed is undone`
                : `the verifier's fail of work package ${id} of audit ${context.audit.id} is overruled for the change as it stands (${made.diffHash.slice(0, 16)}). It is committed once the repository's checks pass on it`;
        return {
            // Shown to the operator, not only to the model: exactly what was decided
            systemMessage: `refactor: ${said}.`,
            hookSpecificOutput: {
                hookEventName: "UserPromptSubmit",
                additionalContext: `REFACTOR-DECISION-RECORDED: ${said}. /refactor:audit carries it out.`,
            },
        };
    } catch (error) {
        return refuse(
            error instanceof Problems
                ? error.problems.join(" ")
                : `The hook failed: ${error.message}`
        );
    }
}

const ungranted = (reason) => ({
    decision: "block",
    reason: `refactor plugin: nothing was granted. ${reason}`,
});

/** Records or revokes the operator's grant of autonomous mode, or blocks the prompt. */
async function recordGrant(input, env, prompt, home) {
    const tell = (said) => ({
        // Shown to the operator, not only to the model: exactly what was granted
        systemMessage: `refactor: ${said}`,
        hookSpecificOutput: {
            hookEventName: "UserPromptSubmit",
            additionalContext: `REFACTOR-GRANT-RECORDED: ${said}`,
        },
    });
    try {
        const revoking = prompt.startsWith(`${COMMAND_PREFIX}revoke`);
        const match = REVOKE_COMMAND.exec(prompt);
        if (revoking && !match)
            return ungranted("The command is exactly /refactor:revoke followed by the audit's id.");
        const asked = revoking ? null : parseGrant(prompt);
        const context = await loadContext(projectRoot(input, env));
        if (!context) return ungranted("This repository has no project config.");
        if (revoking) {
            await revokeGrant(context, match[1], { home });
            return tell(
                `autonomous mode of audit ${match[1]} is revoked. Every decision from here on is the operator's; what was committed stays.`
            );
        }
        const { record, kept } = await giveGrant(context, asked, {
            home,
            sessionId: input.session_id,
        });
        return tell(
            `audit ${record.auditId} on branch ${record.branch} (${record.scope.join(", ") || "the whole repository"}) ${kept ? "still has" : "has"} autonomous mode: agents approve or decline its plan and overrule or drop failed work packages, and it commits on the local branch without asking. /refactor:revoke ${record.auditId} ends it.`
        );
    } catch (error) {
        return ungranted(
            error instanceof Problems
                ? `${error.problems.join(". ")}.`
                : `The hook failed: ${error.message}`
        );
    }
}

/**
 * @returns {Promise<object | null>} Null for any prompt that does not begin with the approval
 *   command or one of the operator's two decisions (one that begins with another command of
 *   the plugin leaves the session marker); otherwise the record is written, or the prompt is
 *   blocked with the reason.
 */
export async function approval(input, env, { home } = {}) {
    const prompt = typeof input.prompt === "string" ? input.prompt : "";
    if (!prompt.startsWith(COMMAND_PREFIX)) return null;
    const agent = Boolean(input.agent_id || input.agent_type);
    if (!agent) {
        try {
            await markSession(projectRoot(input, env), input.session_id, { home });
        } catch (error) {
            // The marker only tells the CLI the hooks are on: without it the CLI says so
            process.stderr.write(`[refactor plugin] session marker: ${error.message}\n`);
        }
    }
    if (DECISIONS.some((name) => prompt.startsWith(`${COMMAND_PREFIX}${name}`)))
        return agent
            ? refuse("Only the operator decides.")
            : recordDecision(input, env, prompt, home);
    if (asksForAutonomy(prompt) || prompt.startsWith(`${COMMAND_PREFIX}revoke`))
        return agent
            ? ungranted("Only the operator grants or revokes autonomous mode.")
            : recordGrant(input, env, prompt, home);
    if (!prompt.startsWith(`${COMMAND_PREFIX}approve`)) return null;
    if (agent) return block("Only the operator approves.");
    const match = APPROVE_COMMAND.exec(prompt);
    if (!match)
        return block(
            "The command is exactly /refactor:approve followed by the 16-character digest of the plan as it was presented."
        );
    try {
        const context = await loadContext(projectRoot(input, env));
        if (!context) return block("This repository has no project config.");
        const record = await approve(context, match[1], { home, sessionId: input.session_id });
        const { workPackages } = await approvalProblems(context, { home });
        const scope = workPackages.map((wp) => `${wp.id} (${wp.paths.join(", ")})`).join("; ");
        return {
            // Shown to the operator, not only to the model: exactly what the approval opened
            systemMessage: `refactor: approved digest ${record.digest} of audit ${record.auditId}. The implementer may now change: ${scope}.`,
            hookSpecificOutput: {
                hookEventName: "UserPromptSubmit",
                additionalContext: `REFACTOR-APPROVAL-RECORDED: the operator approved digest ${record.digest} of audit ${record.auditId} (initiatives ${record.selectedInitiatives.join(", ")}; work packages ${record.workPackages.join(", ")}).`,
            },
        };
    } catch (error) {
        return block(
            error instanceof Problems
                ? error.problems.join(" ")
                : `The approval hook failed: ${error.message}`
        );
    }
}

export const HOOKS = {
    "write-guard": writeGuard,
    "search-guard": searchGuard,
    "read-allow": readAllow,
    "read-log": readLog,
    "agent-end": agentEnd,
    approval,
};
