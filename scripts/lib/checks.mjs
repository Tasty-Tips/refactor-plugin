/**
 * Runs the audited repository's own check commands, exactly as its project config gives them,
 * and compares results with the baseline taken at preflight. The plugin never starts or stops
 * services: a command that needs them is skipped unless the operator said they are running.
 */

import { spawnSync } from "node:child_process";

const TIMEOUT_MS = 30 * 60 * 1000;

/**
 * @param {string} root
 * @param {any} config
 * @param {("impacted" | "full")[]} kinds
 * @param {{ withServices?: boolean }} [options]
 * @returns {{ results: any[], output: string }} One result per configured command, and what
 *   the commands printed (the last 4,000 characters of each).
 */
export function runChecks(root, config, kinds, { withServices = false } = {}) {
    const results = [];
    let output = "";
    for (const kind of kinds) {
        for (const { command, needsServices } of config.checks?.[kind] ?? []) {
            if (needsServices && !withServices) {
                results.push({
                    kind,
                    command,
                    exitCode: null,
                    skipped: "needs services the operator runs",
                });
                output += `$ ${command}\n(skipped: needs services the operator runs)\n\n`;
                continue;
            }
            // Without the test runner's marker: a check that is itself `node --test` must run
            // in full even when this CLI was started from inside a test
            const env = { ...process.env };
            delete env.NODE_TEST_CONTEXT;
            const run = spawnSync(command, {
                cwd: root,
                shell: true,
                encoding: "utf8",
                timeout: TIMEOUT_MS,
                maxBuffer: 64 * 1024 * 1024,
                env,
            });
            const exitCode = run.status ?? 1;
            results.push({ kind, command, exitCode });
            output += `$ ${command}\nexit code: ${exitCode}\n${`${run.stdout ?? ""}${run.stderr ?? ""}`.slice(-4000)}\n\n`;
        }
    }
    return { results, output };
}

/**
 * @param {any[]} baseline
 * @param {any[]} now
 * @returns {string[]} Each command that fails now and did not fail at the baseline.
 */
export function regressions(baseline, now) {
    return now
        .filter(({ exitCode }) => exitCode !== null && exitCode !== 0)
        .filter(({ kind, command }) => {
            const before = baseline.find(
                (check) => check.kind === kind && check.command === command
            );
            return !before || before.exitCode === 0 || before.exitCode === null;
        })
        .map(
            ({ command, exitCode }) =>
                `check failed (exit ${exitCode}) and passed at the baseline: ${command}`
        );
}
