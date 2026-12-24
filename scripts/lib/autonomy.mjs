/**
 * Keeps an autonomous audit from going round in circles. Nobody watches it, so the CLI counts
 * how often each step was asked for without the audit getting anywhere. A step that belongs
 * to one work package ends in that package being given up; any other ends the run with a stop
 * reason in the audit's state (`autonomous.stopped`: a code, the reason, the time). A stop
 * holds until the operator types the grant again.
 */

import { failuresOf } from "./delegation.mjs";
import { plain } from "./markdown.mjs";
import { saveState } from "./project.mjs";
import { packageEntry } from "./stages.mjs";

/** How often one step is asked for before it counts as not going to succeed. */
export const MAX_ISSUES = 5;
/** Two looks at the status within this time are one round. */
const ROUND_MS = 60_000;

const actionable = (steps) => steps.filter((step) => step.run || step.agent);

/** One step, named the same for as long as the audit has not moved. */
function keyOf(state, step) {
    const entry = state.workPackages.find(({ id }) => id === state.activeWorkPackage);
    const place = [
        state.stage,
        state.history.length,
        state.workPackages.map(({ status }) => status[0]).join("") || "-",
        state.activeWorkPackage ?? "-",
        failuresOf(entry),
    ].join("/");
    // The first line of a brief names the audit and the assignment or the work package
    return `${place}/${step.run ?? `${step.agent} ${step.prompt.split("\n")[0]}`}`;
}

/**
 * Called when the session that runs an autonomous audit looks at the status.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ problems: string[], steps: import("./stages.mjs").Step[], grant: any, stop?: { code: string, reason: string } }} inspected
 * @param {{ now?: Date }} [options]
 * @returns {Promise<{ steps: import("./stages.mjs").Step[], stopped?: { code: string, reason: string, at: string } }>}
 *   What to do next, or why the audit stopped.
 */
export async function supervise(context, inspected, { now = new Date() } = {}) {
    const { state } = context;
    const { grantedAt } = inspected.grant.record;
    if (state.autonomous?.grantedAt !== grantedAt) state.autonomous = { grantedAt, issued: [] };
    const own = state.autonomous;
    if (own.stopped) return { steps: [], stopped: own.stopped };
    const stop = async (code, reason) => {
        own.stopped = { code, reason: plain(reason).slice(0, 2000), at: now.toISOString() };
        await saveState(context);
        return { steps: [], stopped: own.stopped };
    };
    const why = inspected.problems.slice(0, 5).join("; ");
    if (inspected.stop) return stop(inspected.stop.code, inspected.stop.reason);
    // Agents that work ahead are counted by their lanes: a lane is lost twice at most
    const steps = actionable(inspected.steps).filter(({ ahead }) => !ahead);
    if (steps.length === 0 && inspected.steps.some(({ ahead }) => ahead)) {
        await saveState(context);
        return { steps: inspected.steps };
    }
    if (steps.length === 0) return stop("blocked", why || "the audit names no next step");

    const issued = steps.map((step) => {
        const key = keyOf(state, step);
        const before = own.issued.find((other) => other.key === key);
        const sameRound = before && now - Date.parse(before.at) < ROUND_MS;
        return {
            step,
            key,
            count: sameRound ? before.count : (before?.count ?? 0) + 1,
            at: sameRound ? before.at : now.toISOString(),
        };
    });
    // Only the steps on the table: a step that is not asked for any more has been carried out
    own.issued = issued.map(({ key, count, at }) => ({ key, count, at }));
    const stuck = issued.find(({ count }) => count > MAX_ISSUES);
    if (!stuck) {
        await saveState(context);
        return { steps: inspected.steps };
    }
    const { step } = stuck;
    const asked = `asked for ${MAX_ISSUES} times without result`;
    const active = state.activeWorkPackage && packageEntry(state, state.activeWorkPackage);
    const settling = ["decide", "package drop", "package start", "advance"].includes(step.run);
    if (active && !settling && !own.giveUp) {
        own.giveUp = {
            workPackageId: active.id,
            reason: `${step.run ? `the command ${step.run}` : step.agent} was ${asked}: ${plain(why)}`.slice(
                0,
                480
            ),
        };
        own.issued = [];
        await saveState(context);
        return { steps: [{ run: "decide" }] };
    }
    const what = `${step.run ?? step.agent} was ${asked}: ${why}`;
    if (state.stage === "approval") return stop("no-plan-decision", what);
    return stop(step.run ? "step-refused" : "agent-failed", what);
}
