import assert from "node:assert/strict";
import { test } from "node:test";

import { refreshTotals } from "../src/jobs/totals.mjs";
import { totalsByCustomer } from "../src/totals.mjs";

test("totalsByCustomer adds up the lines of each customer", () => {
    const lines = [
        { customerId: 1, cents: 500 },
        { customerId: 2, cents: 250 },
        { customerId: 1, cents: 25 },
    ];
    assert.deepEqual(totalsByCustomer(lines), [
        { customerId: 1, cents: 525 },
        { customerId: 2, cents: 250 },
    ]);
});

test("refreshTotals stores one total per customer for the day it was asked for", async () => {
    const stored = [];
    const db = {
        async query(sql, values) {
            if (sql.startsWith("SELECT")) return { rows: [{ customerId: 7, cents: 100 }, { customerId: 7, cents: 50 }] };
            stored.push(values);
            return { rows: [] };
        },
    };
    await refreshTotals({ db, log: { info() {} } }, { day: "2025-11-03" });
    assert.deepEqual(stored, [["2025-11-03", [7], [150]]]);
});
