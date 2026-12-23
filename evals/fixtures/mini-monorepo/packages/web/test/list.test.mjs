import assert from "node:assert/strict";
import { test } from "node:test";

import { renderAnchors, renderFileList } from "../src/list.mjs";

const files = [
    { name: "a", bytes: 1 },
    { name: "b", bytes: 2048 },
    { name: "c", bytes: 3 },
];

test("renderFileList pages the files", () => {
    assert.deepEqual(renderFileList(files), ["a (1 B)\nb (2 kB)", "c (3 B)"]);
});

test("renderFileList keeps the page size in range", () => {
    assert.deepEqual(renderFileList(files, 0), ["a (1 B)", "b (2 kB)", "c (3 B)"]);
});

test("renderAnchors gives one anchor per file", () => {
    assert.deepEqual(renderAnchors([{ name: "Q3 Report.csv" }, { name: "b" }]), ["#q3-report-csv", "#b"]);
});
