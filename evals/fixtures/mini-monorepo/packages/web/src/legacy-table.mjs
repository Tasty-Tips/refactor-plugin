// TODO remove with the old admin screen
/** Renders files as the fixed-width table of the old admin screen. */
export function renderLegacyTable(files) {
    return files.map((file) => `${file.name.padEnd(24)}${String(file.bytes).padStart(10)}`).join("\n");
}
