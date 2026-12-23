/**
 * Reads the options file the operator wrote.
 *
 * @param {string} json The file's content.
 * @returns {{ format: string, batchSize: number }}
 */
export function readOptions(json) {
    return JSON.parse(json);
}
