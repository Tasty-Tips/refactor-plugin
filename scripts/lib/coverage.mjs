/**
 * Derived file-level coverage (D11). Agents record coverage per assignment and method, and
 * list single files only as exceptions; this script works out what that means for every file
 * of the inventory. A cell is one file under one method of one assignment, and exists only
 * where the method applies to the file (the method catalogue says to which). A cell
 * is accounted for when a coverage record or an exception of the assignment's findings file
 * names its file. "Examined" is granted only where the read log shows the agent opened the
 * file; a claim without that counts as covered indirectly.
 */

import { appliesTo, cellsOf } from "./inventory.mjs";
import { underPath } from "./paths.mjs";
import { authorsOf, readsOf } from "./readlog.mjs";

/**
 * @typedef {object} Reconciliation
 * @property {string[]} unaccounted Each cell a findings file leaves out, as
 *   "file (assignment, method)", and each file that is in no assignment although a method
 *   applies to it.
 * @property {Map<string, string[]>} leftOut The left-out cells per assignment, as "file (method)".
 * @property {string[]} pending The assignments without a valid findings file.
 * @property {Record<string, number>} counts Cells per status.
 * @property {number} cells
 * @property {number} claimedNotOpened Cells claimed as examined whose file the author never opened.
 * @property {any[]} assignments Per assignment and method, the counts.
 * @property {any[]} exceptions The cells an agent excepted, and the left-out ones.
 * @property {{ category: string, files: number }[]} noMethodApplies
 */

/**
 * @param {any} inventory
 * @param {any[]} assignments
 * @param {any} methods The method catalogue.
 * @param {Map<string, any>} findingsByAssignment Valid findings documents by assignment id.
 * @param {import("./readlog.mjs").LogEntry[]} log
 * @returns {Reconciliation}
 */
export function reconcile(inventory, assignments, methods, findingsByAssignment, log) {
    const counts = {};
    const unaccounted = [];
    const leftOut = new Map();
    const pending = [];
    const exceptions = [];
    const perAssignment = [];
    const covered = new Set();
    let cells = 0;
    let claimedNotOpened = 0;
    const add = (bag, status) => (bag[status] = (bag[status] ?? 0) + 1);

    for (const assignment of assignments) {
        const findings = findingsByAssignment.get(assignment.id);
        if (!findings) pending.push(assignment.id);
        const opened = readsOf(log, authorsOf(log, assignment.artifact));
        const own = cellsOf(inventory, assignment, methods);
        const perMethod = new Map(
            assignment.methods.map((method) => [method, { method, cells: 0, byStatus: {} }])
        );
        for (const { file, methods: applicable } of own) {
            const { path } = file;
            covered.add(path);
            const exception = findings?.exceptions.find((entry) => entry.path === path);
            for (const method of applicable) {
                cells += 1;
                let status;
                if (!findings) status = "pending";
                else if (exception) {
                    ({ status } = exception);
                    exceptions.push({
                        path,
                        assignment: assignment.id,
                        method,
                        status,
                        reason: exception.reason,
                    });
                } else {
                    status = findings.coverage.find(
                        (entry) =>
                            entry.method === method &&
                            entry.paths.some((prefix) => underPath(path, prefix))
                    )?.status;
                    if (!status) {
                        status = "unaccounted";
                        unaccounted.push(`${path} (${assignment.id}, ${method})`);
                        leftOut.set(assignment.id, [
                            ...(leftOut.get(assignment.id) ?? []),
                            `${path} (${method})`,
                        ]);
                        exceptions.push({ path, assignment: assignment.id, method, status });
                    } else if (status === "examined" && !opened.has(path)) {
                        status = "covered-indirectly";
                        claimedNotOpened += 1;
                    }
                }
                add(counts, status);
                const entry = perMethod.get(method);
                entry.cells += 1;
                add(entry.byStatus, status);
            }
        }
        perAssignment.push({
            id: assignment.id,
            state: findings ? "reported" : "pending",
            files: own.length,
            methods: [...perMethod.values()],
        });
    }

    const noMethod = {};
    for (const file of inventory.files) {
        if (covered.has(file.path)) continue;
        if (methods.methods.some(({ name }) => appliesTo(methods, name, file)))
            unaccounted.push(`${file.path} (in no assignment)`);
        else add(noMethod, file.category);
    }
    return {
        unaccounted,
        leftOut,
        pending,
        counts,
        cells,
        claimedNotOpened,
        assignments: perAssignment,
        exceptions,
        noMethodApplies: Object.entries(noMethod)
            .sort()
            .map(([category, files]) => ({ category, files })),
    };
}

/**
 * @param {{ id: string }} audit
 * @param {any} inventory
 * @param {Reconciliation} result
 * @returns {any} The derived coverage as a document of `schemas/coverage.schema.json`. It
 *   holds no time and no order of its own: the same inputs give the same document.
 */
export function coverageDocument(audit, inventory, result) {
    return {
        schemaVersion: 1,
        auditId: audit.id,
        baseCommit: inventory.baseCommit,
        totals: {
            files: inventory.files.length,
            excluded: inventory.excluded.length,
            cells: result.cells,
            claimedNotOpened: result.claimedNotOpened,
            byStatus: result.counts,
        },
        assignments: result.assignments,
        exceptions: result.exceptions.map(({ reason, ...rest }) =>
            reason ? { ...rest, reason } : rest
        ),
        noMethodApplies: result.noMethodApplies,
    };
}
