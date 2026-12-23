/**
 * The read log: what each plugin agent opened and which artifact it wrote, appended by the
 * plugin's PostToolUse hook as one JSON line per tool call in `<audit>/read-log/<agent>.jsonl`.
 * It turns "examined" from an agent's claim into evidence, and shows which role produced an
 * artifact and what that agent had seen.
 */

import {
    appendFileSync,
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { validatorFor } from "./validate.mjs";

/**
 * @typedef {object} LogEntry
 * @property {string} agent The agent's id.
 * @property {string} role The agent type without the plugin prefix.
 * @property {"read" | "write"} event A read is a file opened, or returned by a search.
 * @property {string} path Repository-relative.
 * @property {string} [at] When, as an ISO time (set on append).
 * @property {"file-request"} [via] Set when the CLI made the change on the agent's request.
 */

/**
 * @param {string} auditDir
 * @param {LogEntry} entry
 */
export function appendLog(auditDir, entry) {
    const dir = join(auditDir, "read-log");
    mkdirSync(dir, { recursive: true });
    const file = `${entry.agent.replace(/[^A-Za-z0-9_-]/g, "_")}.jsonl`;
    // A run that was killed while it wrote left a line without its end. The next entry
    // must not be joined onto it: a whole line gets its end, a torn one is dropped
    if (existsSync(join(dir, file))) {
        const text = readFileSync(join(dir, file), "utf8");
        if (text !== "" && !text.endsWith("\n")) {
            const cut = text.lastIndexOf("\n") + 1;
            let whole = true;
            try {
                JSON.parse(text.slice(cut));
            } catch {
                whole = false;
            }
            writeFileSync(join(dir, file), whole ? `${text}\n` : text.slice(0, cut));
        }
    }
    appendFileSync(
        join(dir, file),
        `${JSON.stringify({ ...entry, at: entry.at ?? new Date().toISOString() })}\n`
    );
}

/**
 * @param {string} auditDir
 * @returns {LogEntry[]} Every entry, oldest first; a line that is not an entry is skipped (a
 *   killed run can leave a torn last line).
 */
export function readLog(auditDir) {
    const dir = join(auditDir, "read-log");
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
        .filter((file) => file.endsWith(".jsonl"))
        .sort()
        .flatMap((file) => readFileSync(join(dir, file), "utf8").split("\n"))
        .flatMap((line) => {
            try {
                const entry = JSON.parse(line);
                return entry && entry.agent && entry.path ? [entry] : [];
            } catch {
                return [];
            }
        })
        .map((entry, index) => ({ entry, index }))
        .sort((a, b) => (a.entry.at ?? "").localeCompare(b.entry.at ?? "") || a.index - b.index)
        .map(({ entry }) => entry);
}

/**
 * @param {LogEntry[]} log
 * @param {string} path An artifact, repository-relative.
 * @returns {{ agent: string, role: string } | null} Who wrote it last: the author of the
 *   file as it is now, since only agents can write an open audit's artifacts with a tool.
 */
export function lastWriter(log, path) {
    const write = log.findLast((entry) => entry.event === "write" && entry.path === path);
    return write ? { agent: write.agent, role: write.role } : null;
}

/**
 * @param {LogEntry[]} log
 * @param {string} path An artifact, repository-relative.
 * @returns {string[]} Every agent that wrote it, the first versions included.
 */
export const authorsOf = (log, path) => [
    ...new Set(
        log
            .filter((entry) => entry.event === "write" && entry.path === path)
            .map((entry) => entry.agent)
    ),
];

/**
 * @param {LogEntry[]} log
 * @param {string[]} agents
 * @returns {Set<string>} Every path those agents opened.
 */
export const readsOf = (log, agents) =>
    new Set(
        log
            .filter((entry) => entry.event === "read" && agents.includes(entry.agent))
            .map((entry) => entry.path)
    );

/**
 * What in the read log is not a log entry. The log is evidence: a line that was changed or
 * cut out of the middle would hide what an agent opened, so it is a problem, not something
 * to skip. Only the last line of a file may be torn (a run that was killed while writing).
 *
 * @param {string} auditDir
 * @returns {Promise<string[]>} One problem per damaged line.
 */
export async function logDamage(auditDir) {
    const dir = join(auditDir, "read-log");
    if (!existsSync(dir)) return [];
    const valid = await validatorFor("read-log-entry");
    const damage = [];
    for (const file of readdirSync(dir)
        .filter((name) => name.endsWith(".jsonl"))
        .sort()) {
        const lines = readFileSync(join(dir, file), "utf8").split("\n");
        for (const [index, line] of lines.entries()) {
            if (line === "") continue;
            let entry;
            try {
                entry = JSON.parse(line);
            } catch {
                // A torn last line: the write was cut off, and nothing follows it
                if (index === lines.length - 1) continue;
            }
            if (entry === undefined || !valid(entry))
                damage.push(
                    `the read log is damaged (read-log/${file}, line ${index + 1} is not a log entry): what the agents opened and wrote can no longer be shown. Restore the line, or give the audit up by removing its folder`
                );
        }
    }
    return damage;
}
