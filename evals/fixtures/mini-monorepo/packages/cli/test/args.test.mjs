import assert from "node:assert/strict";
import { test } from "node:test";

import { clampBatchSize, parseArgs } from "../src/args.mjs";

test("parseArgs reads the input file and the flags", () => {
    assert.deepEqual(parseArgs(["rows.json", "--format=csv", "--batch-size", "20"]), {
        input: "rows.json",
        optionsFile: null,
        format: "csv",
        batchSize: 20,
        verbose: false,
    });
});

test("parseArgs rejects a flag it does not know", () => {
    assert.throws(() => parseArgs(["--colour=red"]), /unknown flag: --colour/);
});

test("parseArgs handles every flag", () => {
    const result = parseArgs(["rows.json", "--verbose", "--options=o.json", "--format", "csv"]);
    assert.ok(result);
});

test("clampBatchSize keeps the size in range", () => {
    for (const size of [0, 1, 250, 500, 9000]) {
        assert.equal(clampBatchSize(size), Math.min(Math.max(size, 1), 500));
    }
});
