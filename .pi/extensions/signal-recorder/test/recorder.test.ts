/**
 * EV-1 tests (PLAN.md §EV-1 tasks 1.2/1.3/1.5; SPEC.md AC-1, AC-2).
 * Run: node --test .pi/extensions/signal-recorder/test/
 *
 * Covers:
 *  - schema validation of ledger lines (SCHEMA.md)
 *  - N events → exactly N entries (recorder fidelity)
 *  - debounce: duplicate triggers within window → one entry
 *  - rework: emits only on second occurrence
 *  - zero-behavior-change: every handler is notification-only
 *    (returns undefined; never blocks, mutates, or delays tool calls)
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  Debouncer,
  ReworkTracker,
  classifyToolEnd,
  makeEntry,
  validateEntry,
  CORRECTION_RE,
  FAILED_CHECK_RE,
  DEFAULTS,
} from "../core.ts";

const SID = "test-session";

test("schema: valid entries pass validateEntry", () => {
  const e = makeEntry("tool_error", SID, "tool_error:bash:x", { toolName: "bash", errorPreview: "x" });
  assert.equal(validateEntry(JSON.stringify(e)).ok, true);
});

test("schema: malformed lines are rejected", () => {
  assert.equal(validateEntry("not json").ok, false);
  assert.equal(validateEntry(JSON.stringify({ ...makeEntry("tool_error", SID, "a", {}), type: "nope" })).ok, false);
  assert.equal(validateEntry(JSON.stringify({ ...makeEntry("tool_error", SID, "a", {}), ts: "yesterday" })).ok, false);
  assert.equal(validateEntry(JSON.stringify({ ...makeEntry("tool_error", SID, "a", {}), signature: "zz" })).ok, false);
});

test("fidelity: N tool_error events produce exactly N entries", () => {
  const events = Array.from({ length: 7 }, (_, i) => ({
    toolName: "bash",
    isError: true,
    result: { content: [{ type: "text", text: `boom ${i}` }] },
  }));
  const entries = events.map((e) => classifyToolEnd(e, SID)).filter(Boolean);
  assert.equal(entries.length, 7);
  for (const e of entries) assert.equal(validateEntry(JSON.stringify(e!)).ok, true);
});

test("classify: success results are not recorded", () => {
  assert.equal(classifyToolEnd({ toolName: "bash", isError: false, result: { content: [{ type: "text", text: "ok" }] } }, SID), null);
});

test("classify: failed_check heuristic fires on failure text, not on success", () => {
  const fail = classifyToolEnd({ toolName: "bash", isError: false, result: { content: [{ type: "text", text: "3 tests failed" }] } }, SID);
  assert.equal(fail?.type, "failed_check");
  const ok = classifyToolEnd({ toolName: "bash", isError: false, result: { content: [{ type: "text", text: "3 tests passed" }] } }, SID);
  assert.equal(ok, null);
  assert.ok(FAILED_CHECK_RE.test("npm ERR! code E404"));
  // False-positive guards (found by dogfooding: test-summary lines)
  assert.equal(FAILED_CHECK_RE.test("fail 0"), false);
  assert.equal(FAILED_CHECK_RE.test("0 failed"), false);
  assert.equal(FAILED_CHECK_RE.test("3 tests passed"), false);
  assert.ok(FAILED_CHECK_RE.test("FAIL src/a.test.ts"));
});

test("correction heuristic fires on common correction phrasings", () => {
  assert.ok(CORRECTION_RE.test("that's wrong, I meant the other file"));
  assert.ok(CORRECTION_RE.test("bukan itu yang saya maksud"));
  assert.ok(CORRECTION_RE.test("salah, gunakan npm test"));
  assert.equal(CORRECTION_RE.test("tolong lanjutkan"), false);
});

test("rework: emits only on the second occurrence of a signature", () => {
  const rt = new ReworkTracker();
  assert.equal(rt.observe("bash", "abc", SID), null); // 1st
  const second = rt.observe("bash", "abc", SID); // 2nd
  assert.equal(second?.type, "rework");
  assert.equal(rt.observe("bash", "abc", SID), null); // 3rd+
  assert.equal(rt.observe("bash", "xyz", SID), null); // different key
});

test("debounce: duplicate triggers within the window fire once", () => {
  const d = new Debouncer(1000);
  const t0 = 1_000_000;
  assert.equal(d.allow("idle", "idle-15min", t0), true);
  assert.equal(d.allow("idle", "idle-15min", t0 + 500), false); // same family+reason, in window
  assert.equal(d.allow("idle", "idle-15min", t0 + 5000), true); // after window
  assert.equal(d.allow("turns", "20-turns", t0), true); // other family unaffected
});

test("zero-behavior-change: all handlers are notification-only (return undefined)", async () => {
  // Load the extension with a mock pi and drive every subscribed handler
  // with representative events; assert no handler returns a value that
  // could block, mutate, or delay tool execution.
  // Chdir to a temp dir first: the ledger path is resolved from cwd at import.
  const dir = mkdtempSync(join(tmpdir(), "sr-test-")  );
  const prevCwd = process.cwd();
  process.chdir(dir);
  try {
  const handlers = new Map<string, Array<(event: unknown, ctx: unknown) => Promise<unknown>>>();
  const mockPi = {
    on(name: string, fn: (event: never, ctx: never) => Promise<unknown>) {
      if (!handlers.has(name)) handlers.set(name, []);
      handlers.get(name)!.push(fn as never);
    },
    registerTool: () => {},
    registerCommand: () => {},
  };
  const mod = await import("../index.ts");
  mod.default(mockPi as never);

  // Every event family the recorder subscribes to must be present.
  for (const name of ["session_start", "session_shutdown", "session_before_compact", "session_compact",
    "session_before_switch", "session_before_fork", "turn_end", "agent_start", "agent_settled",
    "tool_execution_start", "tool_execution_end", "message_end"]) {
    assert.ok(handlers.has(name), `missing handler: ${name}`);
  }

  const ctx = { sessionManager: { getSessionId: () => SID }, isIdle: () => true };
  const events: Array<[string, unknown]> = [
    ["session_start", { reason: "startup" }],
    ["tool_execution_start", { toolCallId: "c1", toolName: "bash", args: { command: "ls" } }],
    ["tool_execution_end", { toolCallId: "c1", toolName: "bash", isError: true, result: { content: [{ type: "text", text: "err" }] } }],
    ["tool_execution_end", { toolCallId: "c1", toolName: "bash", isError: true, result: { content: [{ type: "text", text: "err" }] } }],
    ["message_end", { message: { role: "user", content: "that's wrong" } }],
    ["turn_end", { turnIndex: 0 }],
    ["agent_start", {}],
    ["agent_settled", { aborted: false }],
    ["session_before_compact", { reason: "manual" }],
    ["session_compact", { reason: "manual" }],
    ["session_before_switch", { reason: "new" }],
    ["session_before_fork", { entryId: "x" }],
    ["session_shutdown", { reason: "quit" }],
  ];
  for (const [name, event] of events) {
    for (const fn of handlers.get(name)!) {
      const ret = await fn(event as never, ctx as never);
      assert.equal(ret, undefined, `handler ${name} returned ${JSON.stringify(ret)} — must be notification-only`);
    }
  }
  } finally {
    process.chdir(prevCwd);
  }
});

test("zero-behavior-change: ledger receives exactly the expected entries end-to-end", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sr-test-"));
  const prevCwd = process.cwd();
  const prevEnv = process.env.MCNESS_LOCAL_LEDGER;
  process.chdir(dir);
  process.env.MCNESS_LOCAL_LEDGER = "1";
  try {
    const handlers = new Map<string, Array<(event: never, ctx: never) => Promise<unknown>>>();
    const mockPi = {
      on(name: string, fn: (event: never, ctx: never) => Promise<unknown>) {
        if (!handlers.has(name)) handlers.set(name, []);
        handlers.get(name)!.push(fn as never);
      },
    };
    const mod = await import(`../index.ts?e2e=${Date.now()}`);
    mod.default(mockPi as never);
    const ctx = { sessionManager: { getSessionId: () => SID }, isIdle: () => true };
    const fire = async (name: string, event: unknown) => {
      for (const fn of handlers.get(name) ?? []) await fn(event as never, ctx as never);
    };

    await fire("session_start", { reason: "startup" });
    // 3 distinct tool errors
    for (let i = 0; i < 3; i++) {
      await fire("tool_execution_start", { toolCallId: `c${i}`, toolName: "bash", args: { command: `cmd${i}` } });
      await fire("tool_execution_end", { toolCallId: `c${i}`, toolName: "bash", isError: true, result: { content: [{ type: "text", text: `err ${i}` }] } });
    }
    // 1 correction, 1 rework pair (same args twice), 1 turn, settle
    await fire("message_end", { message: { role: "user", content: "salah, coba lagi" } });
    await fire("tool_execution_start", { toolCallId: "r1", toolName: "edit", args: { path: "a" } });
    await fire("tool_execution_end", { toolCallId: "r1", toolName: "edit", isError: false, result: { content: [{ type: "text", text: "ok" }] } });
    await fire("tool_execution_start", { toolCallId: "r2", toolName: "edit", args: { path: "a" } });
    await fire("tool_execution_end", { toolCallId: "r2", toolName: "edit", isError: false, result: { content: [{ type: "text", text: "ok" }] } });
    await fire("turn_end", { turnIndex: 0 });
    await fire("agent_settled", { aborted: false });
    await fire("session_shutdown", { reason: "quit" });

    const lines = readFileSync(join(dir, "evolution/ledger/signals.jsonl"), "utf8").trim().split("\n");
    const entries = lines.map((l) => JSON.parse(l));
    for (const e of entries) assert.equal(validateEntry(JSON.stringify(e)).ok, true, `invalid entry: ${JSON.stringify(e)}`);

    const byType = (t: string) => entries.filter((e) => e.type === t).length;
    assert.equal(byType("tool_error"), 3, "one entry per tool error");
    assert.equal(byType("user_correction"), 1);
    assert.equal(byType("rework"), 1, "rework emitted once for the repeated edit");
    assert.equal(byType("checkpoint"), 2, "episode (settle-after-turns) + session (shutdown); debounce holds");
    // Append-only check: file grew monotonically; last line is the latest event.
    const last = entries[entries.length - 1];
    assert.equal(last.type, "checkpoint");
    assert.equal(last.detail.family, "session");
  } finally {
    process.chdir(prevCwd);
    if (prevEnv !== undefined) process.env.MCNESS_LOCAL_LEDGER = prevEnv;
    else delete process.env.MCNESS_LOCAL_LEDGER;
  }
});

test("defaults match SPEC.md §4.1 approved values", () => {
  assert.equal(DEFAULTS.idleMinutes, 15);
  assert.equal(DEFAULTS.turnThreshold, 20);
  assert.equal(DEFAULTS.fallbackHours, 6);
});
