/** The CSV export plugin. Nothing imports this file by name: see ../plugins.mjs. */
export function createExporter() {
    return {
        extension: "csv",
        write(rows) {
            return rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
        },
    };
}
