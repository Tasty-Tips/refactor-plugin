/**
 * String length in Unicode code points, for the generated validators' minLength and maxLength.
 * Copied from Ajv 8.20.0 (dist/runtime/ucs2length.js), MIT, see LICENSE.txt in this folder;
 * only the module format differs. Generated validators import it by this path.
 */

/**
 * @param {string} str
 * @returns {number}
 */
export default function ucs2length(str) {
    const len = str.length;
    let length = 0;
    let pos = 0;
    let value;
    while (pos < len) {
        length++;
        value = str.charCodeAt(pos++);
        if (value >= 0xd800 && value <= 0xdbff && pos < len) {
            // high surrogate, and there is a next character
            value = str.charCodeAt(pos);
            if ((value & 0xfc00) === 0xdc00) pos++; // low surrogate
        }
    }
    return length;
}
