import { readFileSync } from "node:fs";

const registry = JSON.parse(readFileSync(new URL("../plugins.json", import.meta.url), "utf8"));

/** Loads an export plugin by its name in plugins.json and returns its exporter. */
export async function loadExporter(name) {
    if (!registry.exporters.includes(name)) throw new Error(`unknown exporter: ${name}`);
    const plugin = await import(`./plugins/${name}.mjs`);
    return plugin.createExporter();
}
