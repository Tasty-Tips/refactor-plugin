import assert from "node:assert/strict";
import { test } from "node:test";

import { sortFiles } from "../src/sort.mjs";

test("sortFiles orders by the field and leaves the input alone", () => {
    const files = [
        { name: "b", bytes: 1 },
        { name: "a", bytes: 2 },
    ];
    assert.deepEqual(
        sortFiles(files, "name").map((file) => file.name),
        ["a", "b"]
    );
    assert.equal(files[0].name, "b");
});

test("sortFiles does not sort by a field it does not know", () => {
    assert.equal(sortFiles([], "date"), null);
});
