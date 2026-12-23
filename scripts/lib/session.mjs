/**
 * The session marker: proof, for the CLI, that the plugin's hooks ran in the session that
 * calls it. The plugin's prompt hook writes one when the operator types a `/refactor:`
 * command; the audit skill passes the session's id to the CLI, which refuses to change an
 * audit from a session that has an id but no marker (the plugin's hooks were off there, so
 * nothing would be guarded or logged). Markers live beside the approval records, outside
 * every repository. A caller that names no session is not checked: the marker tells a
 * session without hooks from one with them, it does not authenticate anyone.
 */

import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

import { textHash } from "./hashing.mjs";
import { realPath } from "./paths.mjs";
import { pluginVersion } from "./plugin-info.mjs";
import { stateDir, writeArtifact } from "./project.mjs";

/** What a session id may look like to be used as a file name. */
const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{7,127}$/;
const KEEP_DAYS = 30;

/** @returns {boolean} True when `id` can name a session (an unfilled placeholder cannot). */
export const isSessionId = (id) => typeof id === "string" && SESSION_ID.test(id);

/**
 * @param {string} root The repository root.
 * @param {string} sessionId
 * @param {string} [home]
 * @returns {string} The marker's path: per repository (by real path) and per session.
 */
export const markerFile = (root, sessionId, home) =>
    join(stateDir(home), "sessions", textHash(realPath(root)).slice(0, 16), `${sessionId}.json`);

/**
 * Records that the plugin's hooks ran in a session, and removes this repository's markers
 * older than a month.
 *
 * @param {string} root
 * @param {unknown} sessionId
 * @param {{ home?: string, now?: Date }} [options]
 * @returns {Promise<boolean>} False when the id cannot name a session.
 */
export async function markSession(root, sessionId, { home, now = new Date() } = {}) {
    if (!isSessionId(sessionId)) return false;
    const file = markerFile(root, sessionId, home);
    await writeArtifact(file, "session-marker", {
        schemaVersion: 1,
        sessionId,
        pluginVersion: pluginVersion(),
        at: now.toISOString(),
    });
    const oldest = now.getTime() - KEEP_DAYS * 24 * 60 * 60 * 1000;
    for (const name of readdirSync(dirname(file))) {
        const other = join(dirname(file), name);
        try {
            if (name.endsWith(".json") && statSync(other).mtimeMs < oldest) rmSync(other);
        } catch {
            // Another session removed it first
        }
    }
    return true;
}

/**
 * @param {string} root
 * @param {unknown} sessionId As the caller gave it.
 * @param {{ home?: string }} [options]
 * @returns {"seen" | "not-seen" | "not-checked"} `not-checked` when no usable id was given.
 */
export function hooksSeen(root, sessionId, { home } = {}) {
    if (!isSessionId(sessionId)) return "not-checked";
    return existsSync(markerFile(root, sessionId, home)) ? "seen" : "not-seen";
}
