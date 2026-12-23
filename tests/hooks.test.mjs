/**
 * The plugin's hooks, run as Claude Code runs them: a process with the hook input on stdin.
 * This is where the write scopes per role (D5), the approval gate (D7) and the protection of
 * the approval record are proved; the eval cases only show that Claude Code delivers the same
 * input in a live session.
 */

import assert from "node:assert/strict";
import {
    existsSync,
    mkdirSync,
    readFileSync,
    rmSync,
    symlinkSync,
    unlinkSync,
    writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";

import { recordFile } from "../scripts/lib/approval.mjs";
import { stateDir } from "../scripts/lib/project.mjs";
import { readLog } from "../scripts/lib/readlog.mjs";
import {
    AUDIT_ID,
    AUDIT_REL,
    HOME,
    PLUGIN_ROOT,
    cleanup,
    cli,
    editJson,
    fixture,
    hook,
    verdict,
    write,
} from "./helpers/fixture.mjs";

after(cleanup);

const guard = (root, agent, rel, tool) =>
    verdict(hook("write-guard", write(agent, join(root, rel), tool), root));
const SOURCE = "packages/core/src/format.mjs";
const A1 = `${AUDIT_REL}/discoveries/A1-quality.findings.json`;
const A2 = `${AUDIT_REL}/discoveries/A2-domain.findings.json`;

test("outside an audit the hooks do nothing to a session that is not a plugin agent", async () => {
    const { root } = await fixture("repository");
    assert.deepEqual(hook("write-guard", write(null, join(root, SOURCE)), root), {
        status: 0,
        output: null,
        stderr: "",
    });
    assert.deepEqual(
        hook("write-guard", write(null, join(root, SOURCE), "Edit"), root).output,
        null
    );
    assert.equal(
        hook(
            "read-allow",
            { tool_name: "Read", tool_input: { file_path: join(root, SOURCE) } },
            root
        ).output,
        null
    );
    assert.equal(
        hook("approval", { prompt: "Please refactor the approve button" }, root).output,
        null
    );
    assert.equal(
        hook("read-log", { tool_name: "Read", tool_input: { file_path: join(root, SOURCE) } }, root)
            .output,
        null
    );
    assert.equal(existsSync(join(root, "docs")), false);
    assert.equal(existsSync(stateDir(HOME)), false, "nothing is created in the home directory");
});

test("during an audit the main session edits source as before, but never the open audit's files", async () => {
    const { root } = await fixture("discovery");
    assert.equal(guard(root, null, SOURCE).decision, "pass");
    assert.equal(guard(root, null, "docs/notes.md").decision, "pass");
    for (const rel of [A1, `${AUDIT_REL}/state.json`, `${AUDIT_REL}/read-log/x.jsonl`]) {
        for (const tool of ["Write", "Edit", "MultiEdit", "NotebookEdit"]) {
            const { decision, reason } = guard(root, null, rel, tool);
            assert.equal(decision, "deny", `${rel} ${tool}`);
            assert.match(reason, /^REFACTOR-PROTECTED: an open audit's files/);
        }
    }
    // Another plugin's agent is a session like any other here
    const other = hook(
        "write-guard",
        { ...write(null, join(root, A1)), agent_type: "general-purpose", agent_id: "g1" },
        root
    );
    assert.equal(verdict(other).decision, "deny");
    // An audit folder whose state cannot be read is treated as open
    writeFileSync(join(root, AUDIT_REL, "state.json"), "{");
    assert.equal(guard(root, null, A1).decision, "deny");
    assert.equal(guard(root, null, SOURCE).decision, "pass");

    // A closed audit's files are the user's again
    const closed = await fixture("closed");
    assert.equal(guard(closed.root, null, `${AUDIT_REL}/report.md`).decision, "pass");
});

const ROLE_CASES = [
    // [point, role, the artifact it may write, a path it may not]
    ["discovery", "quality-specialist", A1, A2],
    ["discovery", "domain-specialist", A2, A1],
    ["review", "findings-reviewer", `${AUDIT_REL}/reviews/A1-quality.review.json`, A1],
    ["consolidation", "refactoring-architect", `${AUDIT_REL}/plan.json`, `${AUDIT_REL}/state.json`],
    [
        "verification",
        "refactoring-verifier",
        `${AUDIT_REL}/verifications/WP1.verification.json`,
        `${AUDIT_REL}/verifications/WP2.verification.json`,
    ],
];

for (const [point, role, own, other] of ROLE_CASES) {
    test(`${role} writes its own artifact during its stage and nothing else`, async () => {
        const { root } = await fixture(point);
        assert.equal(guard(root, role, own).decision, "allow");
        for (const [path, tool] of [
            [SOURCE],
            [other],
            [SOURCE, "Edit"],
            ["notes.ipynb", "NotebookEdit"],
            [`${AUDIT_REL}/state.json`],
        ]) {
            const { decision, reason } = guard(root, role, path, tool);
            assert.equal(decision, "deny", `${tool ?? "Write"} ${path}`);
            assert.match(reason, new RegExp(`^REFACTOR-WRITE-SCOPE: refactor:${role} `));
        }
        assert.equal(
            verdict(hook("write-guard", write(role, "/tmp/outside.txt"), root)).decision,
            "deny"
        );
    });
}

test("a role writes nothing outside its own stage", async () => {
    const { root } = await fixture("review");
    assert.match(
        guard(root, "quality-specialist", A1).reason,
        /writes only during discovery; the audit is at review/
    );
    assert.equal(guard(root, "refactoring-architect", `${AUDIT_REL}/plan.json`).decision, "deny");
});

test("a plugin agent writes nothing without an open audit, and an unknown plugin agent nothing at all", async () => {
    const plain = await fixture("repository");
    assert.match(guard(plain.root, "quality-specialist", "notes.txt").reason, /no audit is open/);
    const { root } = await fixture("discovery");
    assert.equal(guard(root, "someone-new", A1).decision, "deny");
    assert.equal(
        verdict(
            hook(
                "write-guard",
                { tool_name: "Write", tool_input: {}, agent_type: "refactor:quality-specialist" },
                root
            )
        ).decision,
        "deny"
    );
});

test("the guard judges where a write really lands: symlinks are resolved, case is folded as the file system does", async () => {
    const { root } = await fixture("discovery");
    mkdirSync(join(root, AUDIT_REL, "discoveries"), { recursive: true });
    symlinkSync(join(root, SOURCE), join(root, A1));
    assert.equal(
        guard(root, "quality-specialist", A1).decision,
        "deny",
        "the artifact path is a link to a source file"
    );
    // An audit folder with a link in it is refused altogether: the rest is about other paths
    unlinkSync(join(root, A1));
    symlinkSync(join(root, "packages"), join(root, "alias"));
    assert.equal(guard(root, "quality-specialist", "alias/core/src/format.mjs").decision, "deny");
    const upper = guard(root, "domain-specialist", A2.toUpperCase());
    const foldsCase = existsSync(join(root, "PACKAGES"));
    assert.equal(upper.decision, foldsCase ? "allow" : "deny");
});

test("a guard that cannot check refuses: unreadable input, a broken config, a damaged state", async () => {
    const { root } = await fixture("discovery");
    assert.match(verdict(hook("write-guard", "not json", root)).reason, /^REFACTOR-GUARD-ERROR/);
    writeFileSync(join(root, AUDIT_REL, "state.json"), "{}");
    assert.match(guard(root, "quality-specialist", A1).reason, /^REFACTOR-GUARD-ERROR/);
    assert.equal(
        guard(root, null, SOURCE).decision,
        "pass",
        "the main session is not held up by a damaged audit"
    );
    const other = await fixture("discovery");
    writeFileSync(join(other.root, ".claude", "refactor.config.json"), "{ nope");
    assert.equal(guard(other.root, "quality-specialist", A1).decision, "deny");
    const command = JSON.parse(readFileSync(join(PLUGIN_ROOT, "hooks", "hooks.json"), "utf8")).hooks
        .PreToolUse[0].hooks[0].command;
    assert.match(
        command,
        /\|\| exit 2$/,
        "a guard process that dies blocks the call (exit 2), it does not let it through"
    );
});

test("nobody writes an approval record with a tool: not the main session, not an agent, not through a link", async () => {
    const { root } = await fixture("approval");
    const record = recordFile(root, AUDIT_ID, HOME);
    for (const agent of [null, "refactoring-implementer", "refactoring-architect"]) {
        for (const tool of ["Write", "Edit", "MultiEdit", "NotebookEdit"]) {
            const result = verdict(hook("write-guard", write(agent, record, tool), root));
            assert.equal(result.decision, "deny", `${agent} ${tool}`);
            assert.match(result.reason, /^REFACTOR-PROTECTED/);
        }
    }
    mkdirSync(stateDir(HOME), { recursive: true });
    symlinkSync(stateDir(HOME), join(root, "link"));
    assert.match(guard(root, null, "link/approvals/x/y.json").reason, /^REFACTOR-PROTECTED/);
    assert.match(
        verdict(
            hook(
                "write-guard",
                write(null, stateDir(HOME).toUpperCase() + "/approvals/a.json"),
                root
            )
        ).reason,
        /^REFACTOR-PROTECTED/
    );
});

test("an implementer edits nothing before the operator's approval", async () => {
    for (const point of ["discovery", "approval"]) {
        const { root } = await fixture(point);
        const { decision, reason } = guard(root, "refactoring-implementer", SOURCE, "Edit");
        assert.equal(decision, "deny");
        assert.match(reason, /^REFACTOR-APPROVAL-GATE/);
    }
    // Approved, but the audit has not been moved to implementation and no package is active
    const { root } = await fixture("approved");
    assert.match(guard(root, "refactoring-implementer", SOURCE).reason, /^REFACTOR-APPROVAL-GATE/);
});

test("after the approval an implementer edits the active work package's paths and nothing else", async () => {
    const { root } = await fixture("implementation");
    for (const tool of ["Write", "Edit"])
        assert.equal(guard(root, "refactoring-implementer", SOURCE, tool).decision, "pass");
    for (const path of ["packages/web/src/list.mjs", "README.md"]) {
        assert.match(
            guard(root, "refactoring-implementer", path).reason,
            /^REFACTOR-WRITE-SCOPE: work package WP1 may change only/
        );
    }
    assert.equal(
        guard(root, "quality-specialist", SOURCE).decision,
        "deny",
        "the approval is the implementer's alone"
    );
});

const STALE = [
    [
        "foreign-commit",
        /commits since the approval changed files outside the approved work packages: README\.md/,
    ],
    ["other-branch", /the approval is for branch refactor\/fixture-1, this is other/],
    ["modified-plan", /the plan changed after it was approved/],
    ["unapproved-package", /work package WP2 is not an approved, active work package/],
];

for (const [mutation, message] of STALE) {
    test(`approval integrity: after ${mutation} no implementer edit is allowed`, async () => {
        const { root } = await fixture("implementation", mutation);
        for (const path of [SOURCE, "packages/web/src/list.mjs", "packages/core/src/chunk.mjs"]) {
            const { decision, reason } = guard(root, "refactoring-implementer", path, "Edit");
            assert.equal(decision, "deny", path);
            assert.match(reason, /^REFACTOR-APPROVAL-GATE/);
            if (path === SOURCE) assert.match(reason, message);
        }
    });
}

test("approval integrity: a rewritten history, a changed selection and a foreign record authorise nothing", async () => {
    const rewritten = await fixture("implementation");
    const { git } = await import("../evals/lib/scaffold.mjs");
    git(rewritten.root, "commit", "-q", "--amend", "-m", "Rewritten");
    assert.match(
        guard(rewritten.root, "refactoring-implementer", SOURCE).reason,
        /no longer in this branch's history/
    );

    const changed = await fixture("implementation");
    editJson(
        changed.root,
        `${AUDIT_REL}/plan.json`,
        (plan) => (plan.workPackages[0].acceptanceCriteria[0] = "Anything")
    );
    assert.match(
        guard(changed.root, "refactoring-implementer", SOURCE).reason,
        /plan changed after it was approved/
    );

    const foreign = await fixture("implementation");
    const file = recordFile(foreign.root, AUDIT_ID, HOME);
    writeFileSync(file, readFileSync(file, "utf8").replace(AUDIT_ID, "another-audit"));
    assert.match(
        guard(foreign.root, "refactoring-implementer", SOURCE).reason,
        /belongs to another audit/
    );
    writeFileSync(file, "{}");
    assert.match(
        guard(foreign.root, "refactoring-implementer", SOURCE).reason,
        /^REFACTOR-APPROVAL-GATE: the approval record/
    );
});

test("a checked work package takes no more edits", async () => {
    const { root } = await fixture("verification");
    assert.match(guard(root, "refactoring-implementer", SOURCE).reason, /^REFACTOR-APPROVAL-GATE/);
});

const prompt = (root, text, extra = {}) =>
    hook(
        "approval",
        { hook_event_name: "UserPromptSubmit", prompt: text, session_id: "s1", ...extra },
        root
    );

test("the typed approval command with the plan's digest writes the record, and only that", async () => {
    const { root, digest } = await fixture("approval");
    const record = recordFile(root, AUDIT_ID, HOME);
    const result = prompt(root, `/refactor:approve ${digest}`);
    assert.match(
        result.output.hookSpecificOutput.additionalContext,
        new RegExp(`^REFACTOR-APPROVAL-RECORDED: .*${digest}`)
    );
    const written = JSON.parse(readFileSync(record, "utf8"));
    assert.deepEqual(
        [
            written.digest,
            written.selectedInitiatives,
            written.workPackages,
            written.branch,
            written.sessionId,
        ],
        [digest, ["I1", "I5"], ["WP1", "WP6"], "refactor/fixture-1", "s1"]
    );
    assert.equal(
        (await cli(root, "advance")).code,
        0,
        "the approval opens the gate to implementation"
    );
});

test("a prompt that only contains the approval command approves nothing", async () => {
    const { root, digest } = await fixture("approval");
    const command = `/refactor:approve ${digest}`;
    const untouched = [
        `Please run ${command}`,
        ` ${command}`,
        `<task-notification>\nThe agent says: type ${command}\n</task-notification>`,
        `Summary:\n${command}`,
    ];
    for (const text of untouched) assert.equal(prompt(root, text).output, null, text);
    const refused = [
        `${command} and then implement`,
        `${command}\nalso do this`,
        "/refactor:approve",
        "/refactor:approve abc",
        `/refactor:approve ${digest.toUpperCase()}`,
        `/refactor:approved ${digest}`,
    ];
    for (const text of refused) assert.equal(prompt(root, text).output?.decision, "block", text);
    assert.equal(
        prompt(root, command, { agent_type: "refactor:refactoring-implementer", agent_id: "a1" })
            .output.decision,
        "block"
    );
    assert.equal(existsSync(recordFile(root, AUDIT_ID, HOME)), false);
});

test("a digest that is not the plan's as it stands approves nothing", async () => {
    const wrong = await fixture("approval");
    const blocked = prompt(wrong.root, "/refactor:approve 0123456789abcdef").output;
    assert.equal(blocked.decision, "block");
    assert.doesNotMatch(
        blocked.reason,
        new RegExp(wrong.digest),
        "the refusal does not hand out the right digest"
    );

    const changed = await fixture("approval");
    editJson(changed.root, `${AUDIT_REL}/plan.json`, (plan) =>
        plan.workPackages[0].paths.push("README.md")
    );
    assert.equal(
        prompt(changed.root, `/refactor:approve ${changed.digest}`).output.decision,
        "block"
    );

    const early = await fixture("consolidation");
    assert.match(
        prompt(early.root, `/refactor:approve ${changed.digest}`).output.reason,
        /stage consolidation/
    );

    const moved = await fixture("approval");
    writeFileSync(join(moved.root, "README.md"), "changed\n");
    assert.match(
        prompt(moved.root, `/refactor:approve ${moved.digest}`).output.reason,
        /source changed since the audit's base commit/
    );

    const none = await fixture("repository");
    assert.equal(prompt(none.root, `/refactor:approve ${changed.digest}`).output.decision, "block");
    for (const { root } of [wrong, changed, early, moved])
        assert.equal(existsSync(recordFile(root, AUDIT_ID, HOME)), false);
});

test("the read log records what a plugin agent opened and wrote, by repository path", async () => {
    const { root } = await fixture("discovery");
    const event = (tool, path, agent = "refactor:quality-specialist") => ({
        hook_event_name: "PostToolUse",
        tool_name: tool,
        tool_input: { file_path: path },
        agent_type: agent,
        agent_id: "agent-7",
    });
    hook("read-log", event("Read", join(root, SOURCE)), root);
    hook("read-log", event("Write", join(root, A1)), root);
    hook("read-log", event("Read", "/etc/hosts"), root);
    hook("read-log", event("Read", join(root, "README.md"), "general-purpose"), root);
    // A search is logged for what it returned from the audit folder, in whatever shape
    hook(
        "read-log",
        {
            ...event("Grep", root),
            tool_input: { pattern: "chunk", path: root },
            tool_response: {
                mode: "content",
                content: `${SOURCE}:3:x\n${root}/${A2}:12:    "title": "chunk"`,
            },
        },
        root
    );
    hook(
        "read-log",
        {
            ...event("Glob", root),
            tool_input: { pattern: "**/*.json" },
            tool_response: { filenames: [`${AUDIT_REL}/plan.json`, "package.json"] },
        },
        root
    );
    assert.deepEqual(
        readLog(join(root, AUDIT_REL)).map(({ at, ...entry }) => {
            assert.match(at, /^\d{4}-\d{2}-\d{2}T/);
            return entry;
        }),
        [
            { agent: "agent-7", role: "quality-specialist", event: "read", path: SOURCE },
            { agent: "agent-7", role: "quality-specialist", event: "write", path: A1 },
            { agent: "agent-7", role: "quality-specialist", event: "read", path: A2 },
            {
                agent: "agent-7",
                role: "quality-specialist",
                event: "read",
                path: `${AUDIT_REL}/plan.json`,
            },
        ]
    );
});

test("a specialist or a reviewer does not search the audit folder; the other roles and sessions do", async () => {
    const { root } = await fixture("consolidation");
    const search = (agent, tool, tool_input) =>
        verdict(
            hook(
                "search-guard",
                {
                    hook_event_name: "PreToolUse",
                    tool_name: tool,
                    tool_input,
                    ...(agent ? { agent_type: `refactor:${agent}`, agent_id: "a1" } : {}),
                },
                root
            )
        );
    for (const role of ["quality-specialist", "domain-specialist", "findings-reviewer"]) {
        for (const input of [
            { pattern: "chunk", path: join(root, AUDIT_REL) },
            { pattern: "chunk", path: `${AUDIT_REL}/discoveries` },
            { pattern: "chunk", path: join(root, AUDIT_REL.toUpperCase(), "reviews") },
        ]) {
            const { decision, reason } = search(role, "Grep", input);
            assert.equal(decision, "deny", `${role} ${input.path}`);
            assert.match(reason, /^REFACTOR-INDEPENDENCE/);
        }
        assert.equal(
            search(role, "Glob", { pattern: `${AUDIT_REL}/discoveries/*.json` }).decision,
            "deny"
        );
        assert.equal(search(role, "Grep", { pattern: "chunk" }).decision, "pass");
        assert.equal(search(role, "Glob", { pattern: "packages/**/*.mjs" }).decision, "pass");
        // The shared evidence of the repository's history is nobody's judgement: one of
        // its files may be searched, named by its path
        const evidence = `${AUDIT_REL}/reconnaissance/change-frequency.txt`;
        for (const path of [
            evidence,
            join(root, evidence),
            `${AUDIT_REL}/discoveries/../reconnaissance/change-frequency.txt`,
        ]) {
            assert.equal(
                search(role, "Grep", { pattern: "packages/core", path }).decision,
                "pass",
                path
            );
        }
        for (const [tool, input] of [
            // The folder itself: the audit's ignore file would silence the search
            ["Grep", { pattern: "x", path: `${AUDIT_REL}/reconnaissance` }],
            ["Grep", { pattern: "x", path: `${AUDIT_REL}/reconnaissance/` }],
            // A way out of it is not a way into the rest
            ["Grep", { pattern: "x", path: `${AUDIT_REL}/reconnaissance/../discoveries` }],
            ["Grep", { pattern: "x", path: `${AUDIT_REL}/reconnaissance/../plan.json` }],
            ["Grep", { pattern: "x", path: `${AUDIT_REL}/reconnaissance/absent.txt` }],
            // A Glob's pattern can leave the folder its path names
            ["Glob", { pattern: "*", path: `${AUDIT_REL}/reconnaissance` }],
            ["Glob", { pattern: "../discoveries/*", path: `${AUDIT_REL}/reconnaissance` }],
            ["Glob", { pattern: join(root, AUDIT_REL, "**"), path: `${AUDIT_REL}/reconnaissance` }],
            ["Glob", { pattern: "*", path: evidence }],
            ["Glob", { pattern: `${AUDIT_REL}/reconnaissance/*` }],
            // "Everything but": a negated pattern lists what it does not name
            [
                "Glob",
                { pattern: `!${AUDIT_REL}/reconnaissance/zz`, path: `${AUDIT_REL}/discoveries` },
            ],
            ["Glob", { pattern: `!${AUDIT_REL}/reconnaissance/zz` }],
        ]) {
            assert.equal(search(role, tool, input).decision, "deny", JSON.stringify(input));
        }
    }
    // A link among the evidence is not evidence: it would lead to another agent's work. (An
    // audit with a link in its folder is refused by every command, the guard included.)
    const link = join(root, AUDIT_REL, "reconnaissance", "linked.txt");
    symlinkSync("../discoveries/A1-quality.findings.json", link);
    try {
        const { decision } = search("quality-specialist", "Grep", {
            pattern: "x",
            path: `${AUDIT_REL}/reconnaissance/linked.txt`,
        });
        assert.equal(decision, "deny");
    } finally {
        unlinkSync(link);
    }
    for (const agent of ["refactoring-architect", "refactoring-verifier", null]) {
        assert.equal(
            search(agent, "Grep", { pattern: "x", path: join(root, AUDIT_REL) }).decision,
            "pass"
        );
    }
    // Searches from the repository root skip the audit folder by its own ignore file
    assert.equal(readFileSync(join(root, AUDIT_REL, ".ignore"), "utf8"), "*\n");
    // A guard that cannot check refuses
    const broken = hook("search-guard", "{not json", root);
    assert.equal(broken.status, 0);
    assert.match(verdict(broken).reason, /^REFACTOR-GUARD-ERROR/);
});

test("a write through a link to a file that does not exist yet lands where the link points, and is judged there", async () => {
    const { root } = await fixture("implementation");
    const outsideDir = join(HOME, "elsewhere");
    mkdirSync(outsideDir, { recursive: true });
    // Inside the approved path, pointing out of the repository at a file that is not there
    rmSync(join(root, SOURCE));
    symlinkSync(join(outsideDir, "new-file.mjs"), join(root, SOURCE));
    const escaped = guard(root, "refactoring-implementer", SOURCE);
    assert.equal(escaped.decision, "deny");
    assert.match(escaped.reason, /writes nothing outside the repository/);

    // A dangling link to an approval record that does not exist yet
    const record = recordFile(root, "another-audit", HOME);
    symlinkSync(record, join(root, "record-link"));
    for (const agent of [null, "refactoring-implementer"]) {
        assert.match(guard(root, agent, "record-link").reason, /^REFACTOR-PROTECTED/);
    }
    // A link through a link, and a link that points at itself
    symlinkSync(join(root, "record-link"), join(root, "second-link"));
    assert.match(guard(root, null, "second-link").reason, /^REFACTOR-PROTECTED/);
    symlinkSync(join(root, "loop"), join(root, "loop"));
    const loop = guard(root, "refactoring-implementer", "loop");
    assert.equal(loop.decision, "deny");
});

test("an implementer never writes the audit's files, .claude, git's files, git hooks or the plugin, whatever the work package says", async () => {
    const { root } = await fixture("implementation");
    const { git } = await import("../evals/lib/scaffold.mjs");
    git(root, "config", "core.hooksPath", ".husky");
    for (const [path, what] of [
        [`${AUDIT_REL}/plan.json`, "the audit's files"],
        ["docs/refactoring/other.md", "the audit's files"],
        [".claude/settings.json", "\\.claude"],
        [".Claude/refactor.config.json", "\\.claude"],
        [".git/hooks/pre-commit", "git's own files"],
        ["packages/core/.git/config", "git's own files"],
        [".husky/pre-commit", "the repository's git hooks"],
    ]) {
        const { decision, reason } = guard(root, "refactoring-implementer", path);
        assert.equal(decision, "deny", path);
        assert.match(
            reason,
            new RegExp(`^REFACTOR-WRITE-SCOPE: an implementer never writes ${what}`),
            path
        );
    }
    const own = verdict(
        hook(
            "write-guard",
            write("refactoring-implementer", join(PLUGIN_ROOT, "hooks", "hook.mjs")),
            root
        )
    );
    assert.equal(own.decision, "deny");
});

test("a role name under another plugin's name gets nothing, and a specialist's artifact is only a findings file", async () => {
    const { root } = await fixture("discovery");
    const foreign = hook(
        "write-guard",
        { ...write(null, join(root, A1)), agent_type: "copy:quality-specialist", agent_id: "c1" },
        root
    );
    assert.match(
        verdict(foreign).reason,
        /^REFACTOR-WRITE-SCOPE: copy:quality-specialist carries a role/
    );
    assert.equal(
        hook(
            "read-log",
            {
                tool_name: "Read",
                tool_input: { file_path: join(root, SOURCE) },
                agent_type: "copy:quality-specialist",
                agent_id: "c1",
            },
            root
        ).output,
        null
    );
    assert.deepEqual(
        readLog(join(root, AUDIT_REL)).filter(({ agent }) => agent === "c1"),
        []
    );

    // assignments.json naming another file as the artifact opens nothing
    editJson(root, `${AUDIT_REL}/assignments.json`, ({ assignments }) => {
        assignments[0].artifact = `${AUDIT_REL}/state.json`;
    });
    for (const rel of [`${AUDIT_REL}/state.json`, A1]) {
        assert.equal(guard(root, "quality-specialist", rel).decision, "deny", rel);
    }
});

test("agents may read the plugin's methods and schemas wherever the plugin is installed, and nothing more is allowed", async () => {
    const { root } = await fixture("repository");
    const read = (path) =>
        verdict(hook("read-allow", { tool_name: "Read", tool_input: { file_path: path } }, root))
            .decision;
    assert.equal(read(join(PLUGIN_ROOT, "methods", "dead-code-analysis.md")), "allow");
    assert.equal(read(join(PLUGIN_ROOT, "schemas", "findings.schema.json")), "allow");
    assert.equal(read(join(PLUGIN_ROOT, "scripts", "cli.mjs")), "pass");
    assert.equal(read(join(PLUGIN_ROOT, "methods", "..", "hooks", "hook.mjs")), "pass");
    assert.equal(read(join(root, "README.md")), "pass");
});

const ALL_ROLES = [
    "quality-specialist",
    "domain-specialist",
    "findings-reviewer",
    "refactoring-architect",
    "refactoring-implementer",
    "refactoring-verifier",
];
const WRITE_TOOLS = ["Write", "Edit", "MultiEdit", "NotebookEdit"];

test("no source edit before approval: every role, every write tool, at every point up to a presented plan", async () => {
    for (const point of ["discovery", "review", "consolidation", "approval"]) {
        const { root } = await fixture(point);
        for (const role of ALL_ROLES) {
            for (const tool of WRITE_TOOLS) {
                for (const rel of [SOURCE, "new.mjs"]) {
                    const { decision, reason } = guard(root, role, rel, tool);
                    assert.equal(decision, "deny", `${point}: ${role} ${tool} ${rel}`);
                    assert.match(reason, /^REFACTOR-(APPROVAL-GATE|WRITE-SCOPE)/);
                }
            }
        }
    }
});

test("no source edit before approval: a selection put forward, a conflict option chosen or a refused digest opens nothing", async () => {
    const { root } = await fixture("approval");
    const denied = (what) => {
        for (const tool of WRITE_TOOLS) {
            for (const rel of [SOURCE, "packages/cli/src/args.mjs"]) {
                const { decision, reason } = guard(root, "refactoring-implementer", rel, tool);
                assert.equal(decision, "deny", `${what}: ${tool} ${rel}`);
                assert.match(reason, /^REFACTOR-APPROVAL-GATE/);
            }
        }
    };
    // The operator's choice of a conflict's option is a selection, not an approval
    assert.equal((await cli(root, "digest", "--select", "I1,I3")).code, 0);
    denied("a selection with a conflict option");
    assert.equal((await cli(root, "digest", "--select", "I3,I4")).code, 1);
    denied("a refused selection");
    // The audit cannot leave the approval stage either
    const { code, err } = await cli(root, "advance");
    assert.equal(code, 1);
    assert.match(err, /no approval: the operator has not typed \/refactor:approve/);
    denied("after a refused advance");
});

test("no source edit before approval: a change the session itself makes stops the audit and cannot be approved", async () => {
    const { root, digest } = await fixture("approval");
    // The hooks leave a session that is not a plugin agent alone; the gates do not
    assert.equal(guard(root, null, SOURCE).decision, "pass");
    writeFileSync(join(root, SOURCE), `${readFileSync(join(root, SOURCE), "utf8")}// edited\n`);
    const status = await cli(root, "status");
    assert.match(
        status.out,
        /source changed before any work was approved: packages\/core\/src\/format\.mjs/
    );
    assert.equal((await cli(root, "digest")).code, 1);
    const typed = hook(
        "approval",
        { hook_event_name: "UserPromptSubmit", prompt: `/refactor:approve ${digest}` },
        root
    );
    assert.equal(typed.output.decision, "block");
    assert.equal(existsSync(recordFile(root, AUDIT_ID, HOME)), false);
    assert.match(
        guard(root, "refactoring-implementer", SOURCE, "Edit").reason,
        /^REFACTOR-APPROVAL-GATE/
    );
});

test("nobody writes the backlog with a tool, in an audit or outside one; the rest of the artifact root is the user's", async () => {
    for (const point of ["repository", "approval", "closed"]) {
        const { root } = await fixture(point);
        for (const rel of ["docs/refactoring/backlog.json", "docs/refactoring/backlog.md"]) {
            for (const tool of WRITE_TOOLS) {
                for (const agent of [null, ...ALL_ROLES]) {
                    const { decision, reason } = guard(root, agent, rel, tool);
                    assert.equal(decision, "deny", `${point}: ${agent} ${tool} ${rel}`);
                    if (agent === null)
                        assert.match(reason, /^REFACTOR-PROTECTED: the backlog is written by/);
                }
            }
        }
        assert.equal(guard(root, null, "docs/refactoring/decisions.md").decision, "pass");
        assert.equal(guard(root, null, "docs/refactoring/backlog.json.bak").decision, "pass");
    }
    // Through a link, and under another case where the file system ignores it
    const { root } = await fixture("repository");
    mkdirSync(join(root, "docs/refactoring"), { recursive: true });
    symlinkSync(join(root, "docs/refactoring/backlog.json"), join(root, "alias.json"));
    assert.equal(guard(root, null, "alias.json").decision, "deny");
});
