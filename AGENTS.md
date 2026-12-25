# AGENTS.md — project rules for agents working in this repository

You are an agent editing the **Maximal-Elicitation / Self-Evolving Harness** project (pi coding-agent extensions, specs and prototypes). Goal of the project: a harness that elicits specs from users, then evolves its own environment (not model weights) under a locked constitution, and stays understandable to the model.

## Commands
- `node --version` (Node 22+ required) · `npm test` if a package.json exists in the prototype you touch
- Load a project extension: place it in `.pi/extensions/` and run `/reload` in pi
- Activate the project skill: `.agents/skills/interview/` → `/reload`, then `/interview`

## Architecture map
- `SPEC-HARNESS.md` — layers L0–L5 spec (v1.2); `SPEC.md` — layer L6 self-evolution; `PLAN.md` — EV-1…EV-4 implementation order
- `specs/<topic>.md` — one contract per feature; `status: approved` means the owner accepted it (only `self-evolving-harness.md` and `csv-data-export.md` are approved)
- `.pi/extensions/` — in-band code (recorder only; never modifies tool calls or results)
- `evolution/` — ledger, constitution (L1), bench (L2), builder (strategy L3 / enforce L1), reports
- `prototype/fase-0`, `prototype/fase-1` — ratchet AGENTS.md template and interview skill

## Hard constraints (each has a reason — do not remove, only amend with evidence)
1. Never let the work-session agent apply patches to the harness. Reason: maker ≠ reviewer; in-band changes cannot be evaluated cleanly.
2. L1 (`evolution/constitution/`, `evolution/builder/enforce/`) is owner-only. Agent may propose, never write. Reason: no self-granted authority.
3. L2 (`evolution/bench/`) is add-only; never delete or weaken a task, grader or anchor. Reason: removing anchors makes the evaluator always-pass.
4. Apply a patch only if suite + replay + holdout show no decrease and the triggering failure improves. Reason: 55% of "good" proposals regress other cases.
5. Every applied patch = one commit with metadata and an updated model-facing description; `AGENTS.md` stays under 60 lines. Reason: the model must still understand its harness.
6. Caps from `evolution/constitution/caps.yaml` are hard stops. Reason: autonomous loops otherwise re-run benchmarks unbounded.
7. Specs and plans are written in English; conversation with the owner may be in Indonesian. Reason: artifacts must be readable by any agent.

## Pointers
- Contract and 9-round decision log: `specs/self-evolving-harness.md`
- Acceptance criteria AC-1…AC-6: `specs/self-evolving-harness.md` §Acceptance Criteria
- Pi extension API (`registerTool`, `registerCommand`, `appendEntry`, `tool_execution_end`): pi docs `docs/extensions.md`

## Decision log (append, never rewrite)
- 2026-12-24 — L6 spec drafted as three layers (L1 locked / L2 add-only / L3 free via gate); hybrid checkpoints incl. periodic fallback; out-of-band builder; hard caps; staged DoD A→C→B. Source: `specs/self-evolving-harness.md`.
- 2026-12-24 — Owner **approved** the L6 contract incl. the four inferred defaults (caps, idle 15 min / 20 turns / fallback 6 h, M=10 / N=20, holdout outside workspace). Next: EV-1.
- 2026-12-24 — **EV-1 delivered**: signal recorder extension (`.pi/extensions/signal-recorder/`), ledger schema (`evolution/ledger/SCHEMA.md`), 11 unit tests passing, zero-behavior-change verified, dogfooded via pi CLI. Next: EV-2.
- 2026-12-24 — **EV-2 delivered**: benchmark runner (`evolution/builder/run-bench.ts`), baseline recorded (`evolution/reports/baseline.json`), suite/replay/holdout evaluation sets, constitutional anchors (`evolution/constitution/anchors.yaml`), and add-only anti-weakening tests. Next: EV-3.
- 2026-12-24 — **EV-3 delivered**: builder pipeline (`evolution/builder/run-cycle.ts`), signal clustering (`cluster.ts`), strategy proposal synthesis (`strategy/propose.ts`), admission control (`enforce/admit.ts`), evaluation gate (`enforce/gate.ts`), apply with commit metadata (`enforce/apply.ts`), automatic rollback (`enforce/rollback.ts`), cap stop enforcement (`caps.yaml`), and 7 builder tests passing. Next: EV-4.
- 2026-12-25 — **EV-4 delivered**: coherence review (`builder/strategy/coherence.ts`), per-cycle report + metrics wiring (`builder/report.ts`), DoD C/B validators (`reports/dod-c.json`, `dod-b.json`, `metrics.json`, `evolution-report.md`), 13 builder tests passing. Next: real cycles to reach DoD A/C/B.
- 2026-12-25 — **Watcher daemon delivered**: `watch-core.ts` + `watch.ts` tails ledger checkpoints out-of-band; auto-spawned via `signal-recorder` on `session_start` with pidfile locks; 33 tests passing.
