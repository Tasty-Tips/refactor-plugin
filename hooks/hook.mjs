/**
 * Entry point of every hook in `hooks.json`: `node hook.mjs <mode>`, hook input on stdin.
 * The logic is in `scripts/lib/hooks.mjs`. This file decides only what a failure means:
 * the two guards fail closed (a guard that cannot check denies, since Claude Code lets a
 * call through when its hook merely crashes); the others fail open and say so on stderr,
 * because nothing depends on them letting something through.
 */

import { readFileSync } from "node:fs";

const mode = process.argv[2];
const GUARDS = { "write-guard": "write", "search-guard": "search" };

try {
    const input = JSON.parse(readFileSync(0, "utf8"));
    // Most calls are none of the plugin's business: answer those without loading anything
    const plain =
        (mode === "approval" && !String(input.prompt ?? "").startsWith("/refactor:")) ||
        ((mode === "read-log" || mode === "search-guard") && !input.agent_type);
    if (!plain) {
        const { HOOKS } = await import("../scripts/lib/hooks.mjs");
        if (!Object.hasOwn(HOOKS, mode)) throw new Error(`unknown hook mode "${mode}"`);
        const output = await HOOKS[mode](input, process.env);
        if (output) process.stdout.write(JSON.stringify(output));
    }
} catch (error) {
    if (Object.hasOwn(GUARDS, mode)) {
        process.stdout.write(
            JSON.stringify({
                hookSpecificOutput: {
                    hookEventName: "PreToolUse",
                    permissionDecision: "deny",
                    permissionDecisionReason: `REFACTOR-GUARD-ERROR: the refactor plugin's ${GUARDS[mode]} guard could not check this call (${error.message}), so it is refused. Disable the plugin to work without the guard.`,
                },
            })
        );
    } else {
        process.stderr.write(`[refactor plugin] ${mode} hook: ${error.message}\n`);
    }
}
