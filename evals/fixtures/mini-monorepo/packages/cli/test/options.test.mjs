import assert from "node:assert/strict";
import { test } from "node:test";

import { readOptions } from "../src/options.mjs";

test("readOptions returns the format and the batch size", () => {
    assert.deepEqual(readOptions('{ "format": "csv", "batchSize": 2 }'), { format: "csv", batchSize: 2 });
});
