import { loadExporter } from "../../core/src/index.mjs";

/** Splits a list into batches of `size` items. */
function chunk(items, size) {
    const batches = [];
    for (let index = 0; index < items.length; index += size) {
        batches.push(items.slice(index, index + size));
    }
    return batches;
}

/** Exports rows in batches and returns one document per batch. */
export async function exportInBatches(rows, format, batchSize = 100) {
    const exporter = await loadExporter(format);
    return chunk(rows, batchSize).map((batch) => exporter.write(batch));
}
