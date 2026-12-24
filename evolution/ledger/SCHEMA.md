# Signal Ledger Schema (EV-1)

**File:** `evolution/ledger/signals.jsonl` — append-only, one JSON object per line, never rewritten.
**Written by:** `.pi/extensions/signal-recorder/` (in-band, append-only).
**Read by:** out-of-band builder (EV-3) and benchmark/replay tooling (EV-2).

## Fields

| Field | Type | Required | Meaning |
|---|---|---|---|
| `ts` | string (ISO 8601 UTC) | yes | when the event was observed |
| `type` | `"tool_error" \| "user_correction" \| "gate_violation" \| "failed_check" \| "rework" \| "checkpoint"` | yes | failure class or checkpoint trigger |
| `session_id` | string | yes | pi session id (`ctx.sessionManager.getSessionId()`) |
| `entry_ref` | string \| null | yes | tool call id, message id, or null if unavailable |
| `task_ref` | string \| null | yes | task-contract id when one exists (Fase 2 integration); null in EV-1 |
| `signature` | string | yes | stable hash identifying the failure pattern (dedup key for candidates) |
| `detail` | object | yes | type-specific payload (see below) |

## `detail` payloads

- **tool_error** — `{toolName, errorPreview}` where `errorPreview` is the first 200 chars of the error text.
- **failed_check** — `{toolName, match}` — heuristic: bash/edit result text matching test-failure patterns (see `core.ts` `FAILED_CHECK_RE`). Conservative by design; false negatives preferred over noise.
- **user_correction** — `{preview}` — first 200 chars of the user message matching correction patterns (`CORRECTION_RE`). Heuristic; documented as such.
- **gate_violation** — `{source, reason}` — reserved for the Fase 2 enforcement gate and EV-3 admission control; the type exists from EV-1 so the ledger format is stable.
- **rework** — `{toolName, count}` — same tool+args signature observed a second time within the session (first repeat only; further repeats do not re-emit).
- **checkpoint** — `{family, reason}` — one entry per fired reflection checkpoint. Families: `episode`, `idle`, `turns`, `session`, `fallback`. `reason` explains which threshold fired.

## Signature computation

`signature = djb2hex(normalize(type + ":" + canonicalPayload))` — stable across runs for the same input pattern. Exact function: `hashSignature()` in `core.ts`.

## Invariants (validated by tests)

1. Append-only: the recorder never rewrites, truncates, or deletes the file.
2. One entry per observed event of a class; duplicate triggers within the debounce window are suppressed (checkpoint entries only).
3. The recorder never blocks, mutates, or delays tool calls or results: all handlers are fire-and-forget with synchronous `appendFileSync` wrapped in try/catch that swallows errors.
4. Ledger writes failing must never break the session (silent degradation, logged to stderr at most once per run).
