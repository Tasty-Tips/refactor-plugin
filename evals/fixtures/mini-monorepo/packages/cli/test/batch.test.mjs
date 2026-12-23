import assert from "node:assert/strict";
import { test } from "node:test";

import { exportInBatches } from "../src/batch.mjs";

test("exportInBatches writes one document per batch", async () => {
    const documents = await exportInBatches([["a"], ["b"], ["c"]], "csv", 2);
    assert.deepEqual(documents, ['"a"\n"b"', '"c"']);
});
