/**
 * Validates a document against one of the plugin's JSON Schemas. The schemas in `schemas/`
 * are the contract; what runs here are the validators generated from them
 * (`scripts/validators/*.validate.mjs`, see `scripts/dev/generate-validators.mjs`), so no
 * schema library is needed at run time.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { PLUGIN_ROOT } from "./plugin-info.mjs";

const VALIDATORS_DIR = join(PLUGIN_ROOT, "scripts", "validators");

/**
 * @typedef {object} ValidationResult
 * @property {boolean} valid
 * @property {string[]} errors One line per problem: where in the document, and what is wrong.
 */

/**
 * @returns {string[]} Names of the schemas a document can be validated against.
 */
export function schemaNames() {
    const manifest = JSON.parse(readFileSync(join(VALIDATORS_DIR, "manifest.json"), "utf8"));
    return Object.keys(manifest.schemas).sort();
}

/**
 * The detail Ajv keeps in `params` and leaves out of `message`: which property, which values.
 *
 * @param {{ keyword: string, params: Record<string, unknown> }} error
 * @returns {string}
 */
function errorDetail({ keyword, params }) {
    if (keyword === "additionalProperties") return ` ("${params.additionalProperty}")`;
    if (keyword === "enum") return `: ${JSON.stringify(params.allowedValues)}`;
    if (keyword === "const") return `: ${JSON.stringify(params.allowedValue)}`;
    return "";
}

/**
 * @param {string} schemaName One of `schemaNames()`.
 * @returns {Promise<(document: unknown) => boolean>} The generated validator itself, for a
 *   caller that checks many small documents; its `errors` hold the last refusal.
 */
export async function validatorFor(schemaName) {
    if (!schemaNames().includes(schemaName)) {
        throw new Error(
            `[validate] unknown schema "${schemaName}" (known: ${schemaNames().join(", ")})`
        );
    }
    const validatorUrl = pathToFileURL(join(VALIDATORS_DIR, `${schemaName}.validate.mjs`));
    return (await import(validatorUrl.href)).default;
}

/**
 * @param {string} schemaName One of `schemaNames()`.
 * @param {unknown} document The parsed document.
 * @returns {Promise<ValidationResult>}
 */
export async function validateDocument(schemaName, document) {
    const validate = await validatorFor(schemaName);
    if (validate(document)) return { valid: true, errors: [] };
    return {
        valid: false,
        errors: validate.errors.map(
            (error) =>
                `${error.instancePath || "(document)"}: ${error.message}${errorDetail(error)}`
        ),
    };
}
