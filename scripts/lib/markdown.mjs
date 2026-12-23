/**
 * Text that an agent or a repository wrote, made safe to place in what the plugin prints
 * and in the Markdown it generates. Plans, findings and branch names are written by models
 * that read untrusted code: none of it may pass for the plugin's own lines or markup.
 */

/**
 * Text an agent or a repository wrote (a title, a reason, a branch name), as one line, read
 * in the order it is stored: without the characters that reverse the direction of text.
 *
 * @param {unknown} text
 * @returns {string}
 */
export const plain = (text) =>
    String(text)
        .replace(/[\p{Cc}\u2028\u2029]+/gu, " ")
        .replace(/\p{Bidi_Control}+/gu, "");
/**
 * The same for a Markdown document: no markup of its own. A comment or a tag in a title
 * could hide the lines after it from whoever reads the rendered plan; a link could pass for
 * the plugin's, and an image would be fetched by the viewer.
 */
export const prose = (text) =>
    plain(text)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll("](", "]\\(");
export const cell = (text) => prose(text).replaceAll("|", "\\|");
/** Inside a code span, where a backtick would end the span. */
export const code = (text) => cell(text).replaceAll("`", "'");
