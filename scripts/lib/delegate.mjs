/**
 * Carries out what an autonomous audit decides without a person: reads the decision agent's
 * file, checks the operator's grant and the fixed rules (`delegation.mjs`), and records the
 * outcome where the operator's own decision would be recorded, marked as delegated. Nothing
 * here runs without a grant that holds. Every decision is also kept, with its reason, in the
 * audit's state, from which the report lists them.
 *
 * The state is saved before the record outside the repository: a run that dies in between
 * leaves a decision that is made again from the same file, to the same result.
 */

import { join } from "node:path";

import { approvalProblems, approveByDelegation, readPlan } from "./approval.mjs";
import { decide, declinePlan } from "./decisions.mjs";
import { failuresOf, judgePackageDecision, judgePlanDecision, mustDrop } from "./delegation.mjs";
import { inFlightNow } from "./preflight.mjs";
import { workingDiff } from "./git.mjs";
import { grantOf } from "./grants.mjs";
import { plain } from "./markdown.mjs";
import { selectionOf } from "./plan.mjs";
import { Problems, saveState, writeText } from "./project.mjs";
import { readLog } from "./readlog.mjs";
import { planMarkdown } from "./report.mjs";
import {
    commonProblems,
    failedVerification,
    inspect,
    loadPackageDecision,
    loadPlanDecision,
    packageEntry,
} from "./stages.mjs";

const MAX_REASON = 500;
const short = (text) => {
    const said = plain(text).trim();
    return said.length > MAX_REASON ? `${said.slice(0, MAX_REASON - 1)}…` : said;
};

/** Adds decisions to the audit's list; one on the same subject and failure is replaced. */
function log(state, now, entries) {
    const same = (a, b) =>
        a.kind === b.kind && a.subject === b.subject && (a.failure ?? 0) === (b.failure ?? 0);
    const added = entries.map((entry) => ({
        ...entry,
        reason: short(entry.reason),
        at: now.toISOString(),
    }));
    state.delegated = [
        ...(state.delegated ?? []).filter((old) => !added.some((entry) => same(old, entry))),
        ...added,
    ];
}

const follow = (followUps) => (followUps.length > 0 ? { followUps: followUps.map(plain) } : {});

async function decidePlan(context, grant, { home, now }) {
    const { root, config, audit, state } = context;
    const approval = await approvalProblems(context, { home });
    if (approval.record && approval.problems.length === 0)
        return [`the plan is approved already (digest ${approval.record.digest})`];
    if (state.declined) return ["the plan is declined already"];
    // Everything but the missing decision must hold, as before a digest is shown
    const { problems: blocking } = await inspect(context, { home });
    const others = blocking.filter((problem) => !approval.problems.includes(problem));
    const plan = await readPlan(context);
    if (!plan) throw new Problems(["the audit has no plan"]);
    const { document, problems } = await loadPlanDecision(context, plan, readLog(audit.dir));
    if (others.length > 0 || problems.length > 0) throw new Problems([...others, ...problems]);

    const { initiatives, leftOut } = judgePlanDecision(plan, document);
    // An approval given again starts from this decision alone
    state.delegated = [];
    if (document.outcome === "decline") {
        log(state, now, [
            {
                kind: "decline",
                subject: "plan",
                by: "agent",
                reason: document.reason,
                ...follow(document.followUps),
            },
        ]);
        await declinePlan(context, short(document.reason), { home, now, delegated: true });
        return [`the plan is declined by delegation: ${plain(document.reason)}`];
    }
    log(state, now, [
        {
            kind: "approve",
            subject: "plan",
            by: "agent",
            reason: document.reason,
            ...follow(document.followUps),
        },
        ...document.conflicts.map(({ id, initiativeId, reason }) => ({
            kind: "settle-conflict",
            subject: id,
            by: "agent",
            reason: `${initiativeId ?? "none of its options"}: ${reason}`,
        })),
        ...leftOut.map(({ id, by, reason }) => ({ kind: "leave-out", subject: id, by, reason })),
    ]);
    await saveState(context);
    const record = await approveByDelegation(
        context,
        {
            plan,
            initiatives,
            leftOut,
            reason: short(document.reason),
            grantedAt: grant.record.grantedAt,
        },
        { home, now }
    );
    state.selection = { initiatives, digest: record.digest };
    await saveState(context);
    writeText(
        join(audit.dir, "plan.md"),
        `${planMarkdown(
            audit,
            state,
            plan,
            selectionOf(
                plan,
                initiatives,
                record.delegated.leftOut.map(({ id }) => id)
            ),
            record.digest,
            inFlightNow(root, config) ?? []
        )}\n## Decided by delegation\n\nApproved by delegation, not by the operator: ${record.workPackages.join(", ")}.\nLeft out: ${leftOut.map(({ id }) => id).join(", ") || "nothing"}.\n`
    );
    return [
        `approved by delegation: ${record.workPackages.join(", ")} (digest ${record.digest})`,
        ...leftOut.map(({ id, reason }) => `left out: ${id} (${plain(reason)})`),
    ];
}

async function decidePackage(context, grant, { home, now }) {
    const { root, audit, state } = context;
    const common = await commonProblems(context);
    if (common.length > 0) throw new Problems(common);
    const approval = await approvalProblems(context, { home });
    if (approval.problems.length > 0) throw new Problems(approval.problems);
    const active = approval.workPackages.find(({ id }) => id === state.activeWorkPackage);
    const entry = active && packageEntry(state, active.id);
    if (!active) throw new Problems(["no work package is active: there is nothing to decide"]);
    const failure = failuresOf(entry);
    const giveUp =
        state.autonomous?.grantedAt === grant.record.grantedAt
            ? state.autonomous.giveUp
            : undefined;
    const verification = await failedVerification(context, active, entry);
    const drop = async (by, reason, extra = {}) => {
        log(state, now, [{ kind: "drop", subject: active.id, by, reason, failure, ...extra }]);
        await saveState(context);
        const { dropped } = await decide(context, "drop", active.id, short(reason), {
            home,
            now,
            delegated: true,
        });
        log(
            state,
            now,
            dropped
                .filter((id) => id !== active.id)
                .map((id) => ({
                    kind: "drop",
                    subject: id,
                    by: "rule",
                    reason: `depends on ${active.id} or on one that does`,
                }))
        );
        await saveState(context);
        return [`dropped by delegation: ${dropped.join(", ")} (${plain(reason)})`];
    };
    const rule = mustDrop(entry, verification, giveUp);
    if (rule) return drop("rule", rule);
    if (entry.failedBy !== "verification")
        throw new Problems([
            `${active.id} has not failed a verification: nothing is to be decided`,
        ]);

    const diff = workingDiff(root, active.paths);
    const { document, problems } = await loadPackageDecision(
        context,
        active,
        entry,
        readLog(audit.dir)
    );
    if (problems.length > 0) throw new Problems(problems);
    const refused = judgePackageDecision(document, { entry, verification, diff });
    if (refused.length > 0) throw new Problems(refused);
    const { outcome, reason, followUps } = document;
    if (outcome === "drop") return drop("agent", reason, follow(followUps));
    log(state, now, [
        { kind: outcome, subject: active.id, by: "agent", reason, failure, ...follow(followUps) },
    ]);
    if (outcome === "retry") {
        entry.retry = { failure, instructions: document.instructions };
        await saveState(context);
        return [`${active.id} goes back to the implementer: ${plain(reason)}`];
    }
    await saveState(context);
    await decide(context, "overrule", active.id, short(reason), { home, now, delegated: true });
    return [
        `the verifier's fail of ${active.id} is overruled by delegation: ${plain(reason)}. It is committed once the project's checks pass on it again`,
    ];
}

/**
 * Makes the decision the audit is waiting for.
 *
 * @param {import("./project.mjs").AuditContext} context
 * @param {{ home?: string, now?: Date }} [options]
 * @returns {Promise<string[]>} What was decided, one line each.
 * @throws {Problems} Without a grant, or when the decision cannot be carried out.
 */
export async function decideByDelegation(context, { home, now = new Date() } = {}) {
    const grant = await grantOf(context, { home });
    if (!grant.holds)
        throw new Problems([
            `the operator granted this audit no autonomous mode that holds${grant.problem ? ` (${grant.problem})` : ""}: the decision is the operator's`,
        ]);
    const { stage } = context.state;
    if (stage === "approval") return decidePlan(context, grant, { home, now });
    if (stage === "implementation" || stage === "verification")
        return decidePackage(context, grant, { home, now });
    throw new Problems([`the audit is at stage ${stage}: there is nothing to decide`]);
}
