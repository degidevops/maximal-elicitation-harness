#!/usr/bin/env node
/**
 * Evolution watcher daemon (L3, out-of-band) — the missing automation link.
 *
 * Tails evolution/ledger/signals.jsonl; when the in-band recorder appends a
 * trigger-worthy checkpoint (idle / turns / fallback), runs one evolution
 * cycle (run-cycle.ts) in THIS out-of-band process — respecting the min-gap,
 * lock files, and the constitutional caps enforced inside admit.ts.
 *
 * Usage:
 *   node evolution/builder/watch.ts              # daemon (default)
 *   node evolution/builder/watch.ts --if-due     # single shot: cycle iff due, then exit
 *   node evolution/builder/watch.ts --dry-run    # never apply (passthrough to run-cycle)
 *   node evolution/builder/watch.ts --min-gap 15 # override minutes between cycles
 *
 * Runtime files (gitignored): evolution/builder/watch.lock (watcher pidfile),
 * evolution/builder/cycle.lock (cycle mutex), evolution/builder/watch-state.json
 * (scan offset + last cycle ts), evolution/reports/watcher.log.
 *
 * Auto-start: the signal-recorder extension spawns this script (detached) on
 * session_start; the lockfile makes that idempotent. Kill-switch:
 * EV_WATCHER_AUTOSTART=0.
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync, appendFileSync, statSync, watch as fsWatch } from "node:fs";
import { join } from "node:path";
import { getLedgerPath } from "./ledger-path.ts";
import {
  parseNewEntries,
  dueForCycle,
  acquireLock,
  releaseLock,
  DEFAULT_MIN_GAP_MINUTES,
  type ScanState,
} from "./watch-core.ts";

const ROOT = process.cwd();
const LEDGER = getLedgerPath(ROOT);
const DIR_BUILDER = join(ROOT, "evolution", "builder");
const STATE_PATH = join(DIR_BUILDER, "watch-state.json");
const WATCH_LOCK = join(DIR_BUILDER, "watch.lock");
const CYCLE_LOCK = join(DIR_BUILDER, "cycle.lock");
const LOG_PATH = join(ROOT, "evolution", "reports", "watcher.log");

const args = process.argv.slice(2);
const DRY_RUN = args.includes("--dry-run");
const IF_DUE = args.includes("--if-due");
const minGapIdx = args.indexOf("--min-gap");
const MIN_GAP_MS =
  minGapIdx !== -1 && Number.isFinite(Number(args[minGapIdx + 1]))
    ? Number(args[minGapIdx + 1]) * 60 * 1000
    : DEFAULT_MIN_GAP_MINUTES * 60 * 1000;

function log(msg: string): void {
  const line = `[${new Date().toISOString()}] ${msg}`;
  try {
    mkdirSync(join(ROOT, "evolution", "reports"), { recursive: true });
    appendFileSync(LOG_PATH, line + "\n");
  } catch {
    /* logging must never be fatal */
  }
  if (!IF_DUE) console.log(line);
}

function loadState(): ScanState {
  try {
    const raw = JSON.parse(readFileSync(STATE_PATH, "utf-8")) as ScanState;
    if (typeof raw.offset === "number" && typeof raw.lastCycleTs === "string" || raw.lastCycleTs === null) {
      return { offset: raw.offset, lastCycleTs: raw.lastCycleTs };
    }
  } catch {
    /* fallthrough → bootstrap */
  }
  // Bootstrap: only watch entries appended from now on.
  const offset = existsSync(LEDGER) ? statSync(LEDGER).size : 0;
  return { offset, lastCycleTs: null };
}

function saveState(state: ScanState): void {
  try {
    writeFileSync(STATE_PATH, JSON.stringify(state) + "\n");
  } catch {
    /* non-fatal */
  }
}

async function runCycle(state: ScanState): Promise<void> {
  if (!acquireLock(CYCLE_LOCK)) {
    log("cycle already running elsewhere (cycle.lock held) — skipping");
    return;
  }
  try {
    log(`evolution cycle starting (${DRY_RUN ? "dry-run" : "apply mode"}, min-gap ${Math.round(MIN_GAP_MS / 60000)}m)`);
    const { runEvolutionCycle } = await import("./run-cycle.ts");
    const report = await runEvolutionCycle({ dryRun: DRY_RUN });
    log(`cycle done: clusters=${report.clusters_found} qualifying=${report.qualifying_clusters} admitted=${report.admitted_count} applied=${report.applied_count} rejected=${report.rejected_count} rollback=${report.rollback_occurred}`);
    for (const n of report.notes) log(`  · ${n}`);
  } catch (err) {
    log(`cycle FAILED: ${String(err)}`);
  } finally {
    releaseLock(CYCLE_LOCK);
    state.lastCycleTs = new Date().toISOString();
    saveState(state);
  }
}

async function main(): Promise<void> {
  if (!acquireLock(WATCH_LOCK)) {
    const holder = (() => {
      try { return readFileSync(WATCH_LOCK, "utf-8").trim(); } catch { return "?"; }
    })();
    if (IF_DUE) {
      console.log(`watcher already running (pid ${holder}); --if-due handled by the daemon`);
    } else {
      console.log(`watcher already running (pid ${holder}) — exiting`);
    }
    return;
  }

  const state = loadState();
  saveState(state);
  log(`watcher up (pid ${process.pid}, ${DRY_RUN ? "dry-run" : "apply"}, min-gap ${Math.round(MIN_GAP_MS / 60000)}m, offset ${state.offset})`);

  let scanning = false;
  async function scan(): Promise<void> {
    if (scanning) return;
    scanning = true;
    try {
      if (!existsSync(LEDGER)) return;
      const content = readFileSync(LEDGER, "utf-8");
      const { entries, newOffset } = parseNewEntries(content, state.offset);
      if (newOffset !== state.offset) {
        state.offset = newOffset;
        saveState(state);
      }
      if (dueForCycle(state, entries, Date.now(), MIN_GAP_MS)) {
        const triggers = entries.filter((e) => e.type === "checkpoint").map((e) => String(e.detail?.family));
        log(`trigger checkpoint(s) observed: ${[...new Set(triggers)].join(", ")}`);
        await runCycle(state);
        if (IF_DUE) {
          releaseLock(WATCH_LOCK);
          process.exit(0);
        }
      } else if (IF_DUE && entries.some((e) => e.type === "checkpoint")) {
        log("checkpoint(s) present but min-gap not elapsed — no cycle");
        releaseLock(WATCH_LOCK);
        process.exit(0);
      }
    } catch (err) {
      log(`scan error: ${String(err)}`);
    } finally {
      scanning = false;
    }
  }

  // Event-driven: inotify via fs.watch, debounced.
  try {
    fsWatch(LEDGER, () => {
      setTimeout(() => void scan(), 500);
    });
  } catch (err) {
    log(`fs.watch unavailable (${String(err)}) — falling back to interval polling`);
  }

  // Safety net: interval rescan (covers fs.watch gaps on Android/Termux).
  const interval = setInterval(() => void scan(), 5 * 60 * 1000);
  interval.unref?.();

  // Initial scan (picks up checkpoints written while the watcher was down).
  await scan();

  if (IF_DUE) {
    log("--if-due: nothing due");
    releaseLock(WATCH_LOCK);
    process.exit(0); // fs.watch handle would keep the loop alive otherwise
  }

  const shutdown = (): void => {
    log("watcher shutting down");
    releaseLock(WATCH_LOCK);
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

void main();
