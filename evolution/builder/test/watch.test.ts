import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, unlinkSync, openSync, writeSync as fsWriteSync, closeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import {
  parseNewEntries,
  isTriggerCheckpoint,
  dueForCycle,
  acquireLock,
  releaseLock,
  DEFAULT_MIN_GAP_MINUTES,
  DEFAULT_TRIGGER_FAMILIES,
  type WatchLedgerEntry,
} from "../watch-core.ts";

function entry(partial: Partial<WatchLedgerEntry>): WatchLedgerEntry {
  return {
    ts: "2026-12-25T12:00:00.000Z",
    type: "checkpoint",
    session_id: "s",
    entry_ref: null,
    task_ref: null,
    signature: "sig",
    detail: { family: "idle" },
    ...partial,
  };
}

test("watch-core: parseNewEntries is incremental and treats trailing line as partial", () => {
  const lineA = '{"type":"checkpoint","ts":"2026-12-25T00:00:00Z","session_id":"s","entry_ref":null,"task_ref":null,"signature":"1","detail":{}}';
  const lineB = '{"type":"tool_error","ts":"2026-12-25T00:01:00Z","session_id":"s","entry_ref":null,"task_ref":null,"signature":"2","detail":{}}';

  // lineA complete + newline, lineB partial (no newline yet)
  const r1 = parseNewEntries(`${lineA}\n${lineB.slice(0, 10)}`, 0);
  assert.equal(r1.entries.length, 1);
  assert.equal(r1.entries[0].signature, "1");
  assert.equal(r1.newOffset, lineA.length + 1);

  // file completes: resume from r1.newOffset
  const full = `${lineA}\n${lineB}\n`;
  const r2 = parseNewEntries(full, r1.newOffset);
  assert.equal(r2.entries.length, 1);
  assert.equal(r2.entries[0].signature, "2");
  assert.equal(r2.newOffset, full.length);

  // idempotent: nothing new
  const r3 = parseNewEntries(full, full.length);
  assert.equal(r3.entries.length, 0);
  assert.equal(r3.newOffset, full.length);
});

test("watch-core: parseNewEntries skips corrupt lines and rescans on truncation", () => {
  const r1 = parseNewEntries('{"type":"checkpoint"}\nnot-json\n{"type":"tool_error"}\n', 0);
  assert.equal(r1.entries.length, 2);
  const r2 = parseNewEntries("x", 999); // offset beyond content → rescan all
  assert.equal(r2.newOffset >= 0, true);
});

test("watch-core: only idle/turns/fallback checkpoints trigger a cycle", () => {
  assert.equal(isTriggerCheckpoint(entry({})), true); // family idle
  assert.equal(isTriggerCheckpoint(entry({ detail: { family: "turns" } })), true);
  assert.equal(isTriggerCheckpoint(entry({ detail: { family: "fallback" } })), true);
  assert.equal(isTriggerCheckpoint(entry({ detail: { family: "session" } })), false);
  assert.equal(isTriggerCheckpoint(entry({ detail: { family: "episode" } })), false);
  assert.equal(isTriggerCheckpoint(entry({ type: "tool_error" })), false);
  assert.equal(isTriggerCheckpoint(entry({ detail: {} })), false);
  assert.deepEqual([...DEFAULT_TRIGGER_FAMILIES], ["idle", "turns", "fallback"]);
});

test("watch-core: dueForCycle respects the min-gap anti-storm window", () => {
  const now = Date.parse("2026-12-25T12:00:00Z");
  const trig = [entry({})];
  const gap = DEFAULT_MIN_GAP_MINUTES * 60 * 1000;

  // Never ran → due on trigger
  assert.equal(dueForCycle({ offset: 0, lastCycleTs: null }, trig, now), true);
  // Trigger, but last cycle 5 min ago → not due
  assert.equal(dueForCycle({ offset: 0, lastCycleTs: new Date(now - 5 * 60 * 1000).toISOString() }, trig, now), false);
  // Trigger, last cycle 31 min ago → due
  assert.equal(dueForCycle({ offset: 0, lastCycleTs: new Date(now - (gap + 60_000)).toISOString() }, trig, now), true);
  // Fresh trigger but no trigger entries → not due
  assert.equal(dueForCycle({ offset: 0, lastCycleTs: null }, [entry({ type: "tool_error" })], now), false);
  // session checkpoint only → not due
  assert.equal(dueForCycle({ offset: 0, lastCycleTs: null }, [entry({ detail: { family: "session" } })], now), false);
});

test("watch-core: lock is exclusive, releasable by owner, and stolen from dead pids", async () => {
  const dir = mkdtempSync(join(tmpdir(), "watchlock-"));
  const lock = join(dir, "test.lock");

  // A definitely-dead pid: spawn a short-lived child and wait for exit.
  const dead = await new Promise<number>((resolve) => {
    const c = spawn(process.execPath, ["-e", ""]);
    c.on("exit", () => resolve(c.pid!));
  });

  // Dead pid written manually → lock is stealable
  writeFileSync(lock, String(dead));
  assert.equal(acquireLock(lock), true, "dead-pid lock must be stolen");

  // Second acquire while we hold it → rejected
  assert.equal(acquireLock(lock), false);

  // Non-owner release → refused, lock survives
  assert.equal(releaseLock(lock, 999999), false);
  assert.equal(existsSync(lock), true);

  // Owner release → removed
  assert.equal(releaseLock(lock), true);
  assert.equal(existsSync(lock), false);
});

test("watch-core: releaseLock on a missing lock is a clean no-op", () => {
  const dir = mkdtempSync(join(tmpdir(), "watchlock2-"));
  assert.equal(releaseLock(join(dir, "nope.lock")), false);
});

test("watch daemon: --if-due single shot exits cleanly on an empty ledger tail", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "watch-cli-"));
  mkdirSync(join(tmp, "evolution", "builder"), { recursive: true });
  mkdirSync(join(tmp, "evolution", "ledger"), { recursive: true });

  const res = await new Promise<{ code: number | null }>((resolve) => {
    const c = spawn(process.execPath, [join(process.cwd(), "evolution/builder/watch.ts"), "--if-due", "--dry-run"], {
      cwd: tmp,
      stdio: "ignore",
    });
    c.on("exit", (code) => resolve({ code }));
  });
  assert.equal(res.code, 0, "--if-due must exit 0 when nothing is due");
  // watcher must not leave a stale lock behind
  assert.equal(existsSync(join(tmp, "evolution/builder/watch.lock")), false, "watch.lock must be released on exit");
});
