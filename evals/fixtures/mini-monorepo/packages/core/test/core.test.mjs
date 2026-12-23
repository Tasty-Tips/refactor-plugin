import assert from "node:assert/strict";
import { test } from "node:test";

import { describeFiles, formatBytes, loadExporter, mimeOf } from "../src/index.mjs";

test("formatBytes picks the unit", () => {
    assert.equal(formatBytes(1536), "1.5 kB");
    assert.equal(formatBytes(12), "12 B");
});

test("the csv exporter is loaded by name", async () => {
    const exporter = await loadExporter("csv");
    assert.equal(exporter.write([["a", 'b"c']]), '"a","b""c"');
});

test("an exporter that is not registered is refused", async () => {
    await assert.rejects(loadExporter("xml"), /unknown exporter: xml/);
});

test("mimeOf knows the export formats and falls back to a download", () => {
    assert.equal(mimeOf("csv"), "text/csv");
    assert.equal(mimeOf("mjs"), "text/javascript");
    assert.equal(mimeOf("parquet"), "application/octet-stream");
});

test("describeFiles separates the pages with an empty line", () => {
    const files = [
        { name: "a", bytes: 1 },
        { name: "b", bytes: 2 },
        { name: "c", bytes: 3 },
    ];
    assert.equal(describeFiles(files), "a (1 B)\nb (2 B)\n\nc (3 B)");
});
