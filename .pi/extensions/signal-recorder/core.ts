/**
 * Signal recorder core — pure logic, no pi imports, unit-testable with node --test.
 * Part of EV-1 (see PLAN.md §EV-1, SPEC.md R-EV-01/R-EV-02).
 *
 * Invariants: append-only ledger; never mutates or blocks tool calls;
 * duplicate checkpoint triggers within the debounce window are suppressed.
 */

export const SIGNAL_TYPES = [
  "tool_error",
  "user_correction",
  "gate_violation",
  "failed_check",
  "rework",
  "checkpoint",
] as const;
export type SignalType = (typeof SIGNAL_TYPES)[number];

export const CHECKPOINT_FAMILIES = ["episode", "idle", "turns", "session", "fallback"] as const;
export type CheckpointFamily = (typeof CHECKPOINT_FAMILIES)[number];

export interface SignalEntry {
  ts: string;
  type: SignalType;
  session_id: string;
  entry_ref: string | null;
  task_ref: string | null;
  signature: string;
  detail: Record<string, unknown>;
}

/** Approved EV-1 defaults (SPEC.md §4.1 — do not change silently). */
export const DEFAULTS = {
  idleMinutes: 15,
  turnThreshold: 20,
  fallbackHours: 6,
  debounceSeconds: 60,
} as const;

/** Correction patterns (heuristic; false negatives preferred over noise). */
export const CORRECTION_RE =
  /\b(that'?s?\s+(wrong|not\s+right|incorrect)|no,?\s+(that'?s|you)|bukan\s+itu|salah|you\s+mis(took|understood)|should\s+(be|have)\s+been|i\s+(didn'?t|do\s*n't)\s+(ask|want|say)|tolong\s+(jangan|ulangi|perbaiki)|revisi|undo|kembali(like)?kan)\b/i;

/** Failed-check patterns in tool output (conservative). */
export const FAILED_CHECK_RE =
  /\b(?:(?i:\d+\s+tests?\s+failed|assertionerror|error:\s|exit\s+code\s+[1-9]|build\s+failed|command\s+failed|npm\s+err!)|FAIL(?:ED|URE)?\b(?!\s*\d))/v;

/** djb2-based stable hex signature. */
export function hashSignature(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) + h + input.charCodeAt(i)) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export function makeEntry(
  type: SignalType,
  sessionId: string,
  signatureInput: string,
  detail: Record<string, unknown>,
  opts: { entryRef?: string | null; taskRef?: string | null; ts?: string } = {},
): SignalEntry {
  return {
    ts: opts.ts ?? new Date().toISOString(),
    type,
    session_id: sessionId,
    entry_ref: opts.entryRef ?? null,
    task_ref: opts.taskRef ?? null,
    signature: hashSignature(signatureInput),
    detail,
  };
}

/** Classify a finalized tool call (tool_execution_end event shape). */
export function classifyToolEnd(
  event: { toolName: string; isError: boolean; result?: { content?: Array<{ type: string; text?: string }> } },
  sessionId: string,
): SignalEntry | null {
  const text = (event.result?.content ?? [])
    .filter((c) => c.type === "text" && typeof c.text === "string")
    .map((c) => c.text as string)
    .join("\n");

  if (event.isError) {
    return makeEntry(
      "tool_error",
      sessionId,
      `tool_error:${event.toolName}:${text.slice(0, 200)}`,
      { toolName: event.toolName, errorPreview: text.slice(0, 200) },
      { entryRef: null },
    );
  }
  const m = FAILED_CHECK_RE.exec(text);
  if (m && (event.toolName === "bash" || event.toolName === "edit")) {
    return makeEntry(
      "failed_check",
      sessionId,
      `failed_check:${event.toolName}:${m[0]}`,
      { toolName: event.toolName, match: m[0] },
    );
  }
  return null;
}

/** Rework tracker: emits once when the same tool+args signature repeats. */
export class ReworkTracker {
  private seen = new Map<string, number>();
  /** Returns a rework entry on the SECOND occurrence of a signature, else null. */
  observe(toolName: string, argsKey: string, sessionId: string): SignalEntry | null {
    const key = `${toolName}:${argsKey}`;
    const n = (this.seen.get(key) ?? 0) + 1;
    this.seen.set(key, n);
    if (n !== 2) return null;
    return makeEntry("rework", sessionId, `rework:${key}`, { toolName, count: 2 });
  }
}

/**
 * Checkpoint debounce: at most one trigger per family per window,
 * and identical reasons never fire twice inside the window.
 */
export class Debouncer {
  private last = new Map<string, number>(); // family -> epoch ms
  private lastReason = new Map<string, string>(); // family -> reason
  private windowMs: number;
  constructor(windowMs: number = DEFAULTS.debounceSeconds * 1000) {
    this.windowMs = windowMs;
  }

  /**
   * Returns true if this family may fire now (window-based debounce).
   * Duplicate-candidate suppression for identical signal signatures is the
   * builder's job (EV-3); the recorder only prevents rapid re-fires.
   */
  allow(family: CheckpointFamily, reason: string, nowMs: number = Date.now()): boolean {
    const lastAt = this.last.get(family);
    if (lastAt !== undefined && nowMs - lastAt < this.windowMs) return false;
    this.last.set(family, nowMs);
    this.lastReason.set(family, reason);
    return true;
  }
}

/** Validate a ledger line against SCHEMA.md. */
export function validateEntry(line: string): { ok: boolean; error?: string } {
  let e: unknown;
  try {
    e = JSON.parse(line);
  } catch {
    return { ok: false, error: "not JSON" };
  }
  const o = e as Record<string, unknown>;
  if (typeof o.ts !== "string" || Number.isNaN(Date.parse(o.ts))) return { ok: false, error: "bad ts" };
  if (typeof o.type !== "string" || !SIGNAL_TYPES.includes(o.type as SignalType)) return { ok: false, error: "bad type" };
  if (typeof o.session_id !== "string" || !o.session_id) return { ok: false, error: "bad session_id" };
  if (!("entry_ref" in o) || !("task_ref" in o)) return { ok: false, error: "missing entry_ref/task_ref" };
  if (typeof o.signature !== "string" || !/^[0-9a-f]{8}$/.test(o.signature)) return { ok: false, error: "bad signature" };
  if (typeof o.detail !== "object" || o.detail === null) return { ok: false, error: "bad detail" };
  return { ok: true };
}
