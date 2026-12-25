/**
 * Watcher core logic (L3, out-of-band trigger) — PLAN EV-3/§3.1 + contract
 * "hybrid checkpoints trigger the builder". Pure functions + fs lock helpers;
 * no daemon side effects here (see watch.ts for the process).
 *
 * Trigger model: the in-band recorder appends checkpoints (idle/turns/fallback/
 * episode/session) to the ledger. The watcher tails the ledger, and when a
 * trigger-worthy checkpoint arrives (and the min-gap has elapsed) it runs one
 * evolution cycle via run-cycle.ts. Caps remain the hard stop (admit.ts).
 */

import {
  existsSync,
  readFileSync,
  unlinkSync,
  openSync,
  writeSync,
  closeSync,
} from "node:fs";

export interface WatchLedgerEntry {
  ts: string;
  type: string;
  session_id: string;
  entry_ref: string | null;
  task_ref: string | null;
  signature: string;
  detail: Record<string, unknown>;
}

/** Checkpoint families that trigger an evolution cycle. */
export const DEFAULT_TRIGGER_FAMILIES = ["idle", "turns", "fallback"] as const;

/** Minimum time between two evolution cycles (anti-storm). */
export const DEFAULT_MIN_GAP_MINUTES = 30;

export interface ScanState {
  /** Byte offset into the ledger already consumed by the watcher. */
  offset: number;
  /** ISO ts of the last cycle the watcher started (null = never). */
  lastCycleTs: string | null;
}

/**
 * Parse only the freshly appended part of the ledger.
 * The trailing line is treated as partial unless the file content ends
 * with a newline; corrupt lines are skipped, never fatal.
 */
export function parseNewEntries(
  content: string,
  offset: number,
): { entries: WatchLedgerEntry[]; newOffset: number } {
  if (offset > content.length) offset = 0; // file shrank/truncated → rescan all
  const fresh = content.slice(offset);
  const parts = fresh.split("\n");
  const completeLines = parts.slice(0, -1); // last element is partial or ""
  let consumed = 0;
  const entries: WatchLedgerEntry[] = [];
  for (const line of completeLines) {
    consumed += line.length + 1; // +1 for the newline
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      entries.push(JSON.parse(trimmed) as WatchLedgerEntry);
    } catch {
      /* skip corrupt line */
    }
  }
  return { entries, newOffset: offset + consumed };
}

/** True only for checkpoint entries whose family is trigger-worthy. */
export function isTriggerCheckpoint(
  entry: WatchLedgerEntry,
  families: readonly string[] = DEFAULT_TRIGGER_FAMILIES,
): boolean {
  if (entry.type !== "checkpoint") return false;
  const family = entry.detail?.family;
  return typeof family === "string" && (families as readonly string[]).includes(family);
}

/** A cycle is due iff at least one trigger entry is new AND the gap elapsed. */
export function dueForCycle(
  state: ScanState,
  newEntries: WatchLedgerEntry[],
  nowMs: number,
  minGapMs: number = DEFAULT_MIN_GAP_MINUTES * 60 * 1000,
): boolean {
  if (state.lastCycleTs) {
    const last = Date.parse(state.lastCycleTs);
    if (Number.isFinite(last) && nowMs - last < minGapMs) return false;
  }
  return newEntries.some((e) => isTriggerCheckpoint(e));
}

/** Acquire an exclusive pidfile lock; steals it only if the holder is dead. */
export function acquireLock(
  lockPath: string,
  pid: number = process.pid,
  killImpl: (pid: number, sig: number) => unknown = process.kill.bind(process),
): boolean {
  if (existsSync(lockPath)) {
    try {
      const oldPid = parseInt(readFileSync(lockPath).toString().trim(), 10);
      if (Number.isFinite(oldPid)) {
        try {
          killImpl(oldPid, 0); // signal 0 = liveness probe
          return false; // holder alive → not acquired
        } catch {
          /* holder dead → steal */
        }
      }
    } catch {
      /* unreadable → steal */
    }
  }
  try {
    unlinkSync(lockPath);
  } catch {
    /* nothing to remove */
  }
  try {
    const fd = openSync(lockPath, "wx");
    writeSync(fd, Buffer.from(String(pid)));
    closeSync(fd);
    return true;
  } catch {
    return false;
  }
}

/** Release a pidfile lock only if we own it. */
export function releaseLock(
  lockPath: string,
  pid: number = process.pid,
): boolean {
  try {
    if (!existsSync(lockPath)) return false;
    const owner = parseInt(readFileSync(lockPath).toString().trim(), 10);
    if (owner !== pid) return false;
    unlinkSync(lockPath);
    return true;
  } catch {
    return false;
  }
}
