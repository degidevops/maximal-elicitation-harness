/**
 * Signal recorder extension (EV-1, R-EV-01/R-EV-02).
 *
 * In-band recorder ONLY: appends failure-class events and checkpoint
 * triggers to evolution/ledger/signals.jsonl. Never mutates tool calls,
 * never blocks, never delays. All handlers are fire-and-forget; ledger
 * write failures are swallowed (silent degradation, one stderr note).
 *
 * Checkpoint families (SPEC.md §3.3 step 2):
 *   episode  — task-episode closure (fires when a settle follows >=1 turn
 *              with no new user input; contract-based closure arrives with Fase 2)
 *   idle     — agent_settled + idleMinutes elapsed without a new run
 *   turns    — turnThreshold turns since last reflection
 *   session  — session_before_compact / session_compact / session_shutdown /
 *              session_before_switch / session_before_fork
 *   fallback — every fallbackHours, for sessions that never end
 */

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";
import { spawn } from "node:child_process";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import {
  DEFAULTS,
  Debouncer,
  ReworkTracker,
  classifyToolEnd,
  CORRECTION_RE,
  makeEntry,
  hashSignature,
  type SignalEntry,
  type CheckpointFamily,
} from "./core.ts";

export function resolveLedgerPath(cwd: string = process.cwd()): string {
  if (process.env.MCNESS_LEDGER_PATH) {
    return process.env.MCNESS_LEDGER_PATH;
  }
  if (process.env.MCNESS_LOCAL_LEDGER === "1") {
    return join(cwd, "evolution", "ledger", "signals.jsonl");
  }
  return join(homedir(), ".mcness", "signals.jsonl");
}

export default function (pi: ExtensionAPI) {
  const ledgerPath = resolveLedgerPath(process.cwd());
  const debouncer = new Debouncer();
  const rework = new ReworkTracker();
  const argsByKey = new Map<string, string>(); // toolCallId -> args key
  let turnsSinceReflection = 0;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  let fallbackTimer: ReturnType<typeof setInterval> | null = null;
  let warned = false;
  let sessionId = "unknown";

  function append(entry: SignalEntry): void {
    try {
      mkdirSync(dirname(ledgerPath), { recursive: true });
      appendFileSync(ledgerPath, JSON.stringify(entry) + "\n");
    } catch (err) {
      if (!warned) {
        warned = true;
        console.error(`[signal-recorder] ledger write failed (degraded, session unaffected): ${String(err)}`);
      }
    }
  }

  function fireCheckpoint(family: CheckpointFamily, reason: string): void {
    if (!debouncer.allow(family, reason)) return;
    turnsSinceReflection = 0;
    append(
      makeEntry("checkpoint", sessionId, `checkpoint:${family}:${reason}`, { family, reason }),
    );
  }

  function clearIdleTimer(): void {
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
  }

  pi.on("session_start", async (_event, ctx) => {
    sessionId = ctx.sessionManager.getSessionId() ?? "unknown";
    // Fallback timer: sessions that never idle/compact/end must still reflect.
    fallbackTimer = setInterval(
      () => fireCheckpoint("fallback", `no-checkpoint-for-${DEFAULTS.fallbackHours}h`),
      DEFAULTS.fallbackHours * 3600 * 1000,
    );
    fallbackTimer.unref?.(); // never keep the process alive for the recorder

    // Auto-ensure the evolution watcher daemon is alive in the background.
    // Idempotent: watch.ts acquires watch.lock; if already running it exits cleanly.
    // Kill-switch: set EV_WATCHER_AUTOSTART=0 in env.
    if (process.env.EV_WATCHER_AUTOSTART !== "0") {
      try {
        const mcnessRoot = process.env.MCNESS_ROOT || join(homedir(), "project", "harness");
        const watchScript = join(mcnessRoot, "evolution", "builder", "watch.ts");
        const child = spawn(process.execPath, [watchScript], {
          cwd: mcnessRoot,
          detached: true,
          stdio: "ignore",
          env: process.env,
        });
        child.unref();
      } catch {
        /* watcher auto-spawn failure must never degrade or delay session */
      }
    }
  });

  pi.on("session_shutdown", async (event, _ctx) => {
    clearIdleTimer();
    if (fallbackTimer) {
      clearInterval(fallbackTimer);
      fallbackTimer = null;
    }
    fireCheckpoint("session", `session_shutdown:${event.reason}`);
  });

  // --- Session lifecycle checkpoints -------------------------------------
  pi.on("session_before_compact", async () => {
    fireCheckpoint("session", "session_before_compact");
  });
  pi.on("session_compact", async () => {
    fireCheckpoint("session", "session_compact");
  });
  pi.on("session_before_switch", async () => {
    fireCheckpoint("session", "session_before_switch");
  });
  pi.on("session_before_fork", async () => {
    fireCheckpoint("session", "session_before_fork");
  });

  // --- Turn / episode / idle / turns checkpoints --------------------------
  pi.on("turn_end", async () => {
    turnsSinceReflection += 1;
    if (turnsSinceReflection >= DEFAULTS.turnThreshold) {
      fireCheckpoint("turns", `${turnsSinceReflection}-turns-since-reflection`);
    }
  });

  pi.on("agent_start", async () => {
    clearIdleTimer(); // a new run began: previous episode is over
  });

  pi.on("agent_settled", async (_event, ctx) => {
    // Episode closure: settle after at least one turn counts as an episode end.
    if (turnsSinceReflection > 0) {
      fireCheckpoint("episode", "settle-after-turns");
    }
    // Idle checkpoint: fire only if no new run starts within idleMinutes.
    clearIdleTimer();
    idleTimer = setTimeout(() => {
      if (ctx.isIdle()) fireCheckpoint("idle", `idle-${DEFAULTS.idleMinutes}min`);
    }, DEFAULTS.idleMinutes * 60 * 1000);
    idleTimer.unref?.();
  });

  // --- Failure-class recording -------------------------------------------
  pi.on("tool_execution_start", async (event, _ctx) => {
    try {
      argsByKey.set(event.toolCallId, JSON.stringify(event.args ?? {}));
    } catch {
      argsByKey.set(event.toolCallId, "{}");
    }
  });

  pi.on("tool_execution_end", async (event, _ctx) => {
    const argsKey = argsByKey.get(event.toolCallId) ?? "{}";
    argsByKey.delete(event.toolCallId);
    const entry = classifyToolEnd(
      { toolName: event.toolName, isError: event.isError, result: event.result as never },
      sessionId,
    );
    if (entry) append(entry);
    const rw = rework.observe(event.toolName, hashSignature(argsKey).slice(0, 8), sessionId);
    if (rw) append(rw);
  });

  pi.on("message_end", async (event, _ctx) => {
    const msg = event.message as { role?: string; content?: unknown };
    if (msg.role !== "user") return;
    const text =
      typeof msg.content === "string"
        ? msg.content
        : Array.isArray(msg.content)
          ? msg.content
              .filter((c): c is { type: string; text?: string } => typeof c === "object" && c !== null)
              .map((c) => (typeof c.text === "string" ? c.text : ""))
              .join("\n")
          : "";
    const m = CORRECTION_RE.exec(text);
    if (!m) return;
    append(
      makeEntry(
        "user_correction",
        sessionId,
        `user_correction:${m[0].toLowerCase()}`,
        { preview: text.slice(0, 200) },
      ),
    );
  });
}
