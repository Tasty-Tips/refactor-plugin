/**
 * Runs the audited repository's own check commands, exactly as its project config gives them,
 * and compares results with the baseline taken at preflight. The plugin never starts or stops
 * services: a command that needs them is skipped unless the operator said they are running.
 */

import { spawnSync } from "node:child_process";

const TIMEOUT_MS = 30 * 60 * 1000;
const TAIL = 4000;
const MAX_ERROR_LINES = 80;
const MAX_ERROR_CHARS = 8000;
/** What a line that names a failure tends to hold, whatever tool printed it. */
const ERROR_LINE = /\berror\b|\bfail(?:ed|ure|s)?\b|\bnot ok\b|Error:|[✗✖×❌]/i;
const COLOURS = /\u001b\[[0-9;]*m/g;

/**
 * What of a command's output is kept in the audit: its end, and for a command that failed also
 * the lines before that which name an error. One command can run twenty steps: the compiler's
 * message is then long gone from the end, and the implementer would have to guess it.
 *
 * @param {string} text
 * @param {boolean} failed
 * @returns {string}
 */
export function excerpt(text, failed) {
    if (text.length <= TAIL) return text;
    const end = text.slice(-TAIL);
    if (!failed) return end;
    const named = text
        .slice(0, -TAIL)
        .replace(COLOURS, "")
        .split("\n")
        .filter((line) => ERROR_LINE.test(line))
        .map((line) => line.slice(0, 400));
    if (named.length === 0) return end;
    const kept = named.slice(0, MAX_ERROR_LINES).join("\n").slice(0, MAX_ERROR_CHARS);
    return `Lines further up that name an error${named.length > MAX_ERROR_LINES ? ` (the first ${MAX_ERROR_LINES} of ${named.length})` : ""}:\n${kept}\n\nThe end of the output:\n${end}`;
}

/**
 * @param {string} root
 * @param {any} config
 * @param {("impacted" | "full")[]} kinds
 * @param {{ withServices?: boolean }} [options]
 * @returns {{ results: any[], output: string, whole: string }} One result per configured
 *   command; `output` is what the commands printed, shortened (`excerpt`), `whole` all of it.
 */
export function runChecks(root, config, kinds, { withServices = false } = {}) {
    const results = [];
    let output = "";
    let whole = "";
    for (const kind of kinds) {
        for (const { command, needsServices } of config.checks?.[kind] ?? []) {
            if (needsServices && !withServices) {
                results.push({
                    kind,
                    command,
                    exitCode: null,
                    skipped: "needs services the operator runs",
                });
                const skipped = `$ ${command}\n(skipped: needs services the operator runs)\n\n`;
                output += skipped;
                whole += skipped;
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
            const said = `${run.stdout ?? ""}${run.stderr ?? ""}`;
            const head = `$ ${command}\nexit code: ${exitCode}\n`;
            output += `${head}${excerpt(said, exitCode !== 0)}\n\n`;
            whole += `${head}${said}\n\n`;
        }
    }
    return { results, output, whole };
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
