import assert from "node:assert/strict";
import { test } from "node:test";

import { slugify } from "../src/index.mjs";

test("slugify keeps letters and digits and joins the rest with one dash", () => {
    assert.equal(slugify("Q3 Report (final).csv"), "q3-report-final-csv");
});

test("slugify leaves no dash at either end", () => {
    assert.equal(slugify("  --Draft--  "), "draft");
    assert.equal(slugify("!!!"), "");
});
