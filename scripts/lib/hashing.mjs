/**
 * The plugin's hashes. Those that tie the committed validators to the schemas they were
 * generated from: the generator records them in `scripts/validators/manifest.json` and a test
 * recomputes them, so a schema edited without regenerating, or a validator edited by hand,
 * fails the suite without Ajv being installed anywhere. And the canonical form of a document,
 * which the state's seal, the plan digest and the backlog's fingerprints are hashes of.
 */

import { createHash } from "node:crypto";

/**
 * @param {string} text
 * @returns {string} Hex SHA-256 of the text, line endings normalised to LF.
 */
export function textHash(text) {
    return createHash("sha256").update(text.replaceAll("\r\n", "\n")).digest("hex");
}

/**
 * Hash of a schema's content, not its layout: reformatting a schema file changes nothing a
 * validator is generated from, so it must not make the validators look stale.
 *
 * @param {string} schemaText The schema file's text.
 * @returns {string} Hex SHA-256 of the schema re-serialised without whitespace.
 */
export function schemaHash(schemaText) {
    return textHash(JSON.stringify(JSON.parse(schemaText)));
}

/**
 * @param {unknown} value
 * @returns {string} JSON with object keys in sorted order: the same for every document with
 *   the same content, however it was laid out or ordered.
 */
export function canonicalJson(value) {
    if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
    if (value && typeof value === "object") {
        return `{${Object.keys(value)
            .sort()
            .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
            .join(",")}}`;
    }
    return JSON.stringify(value);
}
