/**
 * The audit's working files: agents' briefs and the whole output of failed checks. They are
 * for the running audit only. The folder ignores itself, so nothing in it is committed or
 * counts as a change; the write guard refuses it to agents and sessions like the rest of the
 * audit. A file that is missing is written again by the next status or check.
 */

import { existsSync } from "node:fs";
import { join } from "node:path";

import { textHash } from "./hashing.mjs";
import { writeText } from "./project.mjs";

/** @returns {string} The repository-relative path of a working file. */
export const workFile = (audit, name) => `${audit.rel}/work/${name}`;

/** Writes one working file. */
export function writeWork(audit, name, text) {
    const ignore = join(audit.dir, "work", ".gitignore");
    if (!existsSync(ignore)) writeText(ignore, "*\n");
    writeText(join(audit.dir, "work", name), text);
}

/**
 * Keeps an agent's brief in a file and returns the prompt that sends the agent to it: the
 * orchestrator then passes on two lines instead of copying the brief, and cannot get it wrong.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ agent: string, prompt: string, file?: string }} step `file` names the brief when
 *   its name means something (a lane's).
 * @returns {string}
 */
export function briefPrompt({ root, audit }, { agent, prompt, file }) {
    // The first line names the audit and the assignment or the work package: one file each,
    // under a name that tells another agent nothing
    const [first] = prompt.split("\n");
    const name = file ?? `brief-${textHash(`${agent}\n${first}`).slice(0, 16)}.md`;
    writeWork(audit, name, `${prompt}\n`);
    return `${first}\nYour whole brief is the file ${join(root, workFile(audit, name))}. Read it in full before anything else, then carry it out exactly.`;
}
