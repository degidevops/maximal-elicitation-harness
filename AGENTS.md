# AGENTS.md — project rules for agents working in mcness

You are an agent editing the **mcness** project (self-evolving harness for pi coding agents). Goal of the project: a harness that evolves its own environment, prompts, and extensions (never model weights) under a locked constitution, while staying completely comprehensible to the model.

## Commands
- `node --version` (Node 22+ required) · `npm test` or `node --test`
- Run test suite: `node --test .pi/extensions/signal-recorder/test/ evolution/bench/test/ evolution/builder/test/`
- Run benchmark: `node evolution/builder/run-bench.ts`
- Run out-of-band watcher: `node evolution/builder/watch.ts` (`--if-due`, `--dry-run`)

## Architecture map
- `SPEC.md` — architectural spec for self-evolution (L1/L2/L3 layers, loop, caps, metrics)
- `PLAN.md` — delivery order EV-1…EV-4 & DoD criteria
- `specs/self-evolving-harness.md` — owner-approved contract and rationale
- `.pi/extensions/signal-recorder/` — in-band recorder (notification-only, zero behavior change)
- `evolution/` — ledger, constitution (L1), bench (L2), builder (strategy L3 / enforce L1), reports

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
- Ledger schema: `evolution/ledger/SCHEMA.md`

## Decision log (append, never rewrite)
- 2026-12-24 — L6 spec drafted as three layers (L1 locked / L2 add-only / L3 free via gate); out-of-band builder; hard caps; staged DoD A→C→B. Source: `specs/self-evolving-harness.md`.
- 2026-12-24 — Owner **approved** the L6 contract incl. the four inferred defaults. Next: EV-1.
- 2026-12-24 — **EV-1 delivered**: signal recorder extension, ledger schema, 11 tests passing, zero-behavior-change verified. Next: EV-2.
- 2026-12-24 — **EV-2 delivered**: benchmark runner, baseline recorded, suite/replay/holdout, anchors, and add-only tests. Next: EV-3.
- 2026-12-24 — **EV-3 delivered**: builder pipeline, signal clustering, L3 proposal, admission control, evaluation gate, apply, rollback, caps enforcement, 7 builder tests. Next: EV-4.
- 2026-12-25 — **EV-4 delivered**: coherence review, per-cycle report, DoD C/B validators, 13 builder tests passing. Next: real cycles to reach DoD A/C/B.
- 2026-12-25 — **Watcher daemon delivered**: `watch-core.ts` + `watch.ts` tails ledger checkpoints out-of-band; auto-spawned via `signal-recorder` on `session_start` with pidfile locks; 33 tests passing.
- 2026-12-25 — **Pivot to pure mcness delivered**: purged legacy elicitation artifacts; renamed repo and project to `mcness`; added self-evolution architecture benchmark; anchors v2; 33 tests passing.
- 2026-12-25 — **G1 delivered**: global ledger path abstraction (`~/.mcness/signals.jsonl`), symlink to `~/.pi/agent/extensions/mcness-recorder`, 36 tests passing. Next: G2.
- 2026-12-25 — **G2 delivered**: Model routing & LLM proposal synthesizer (`models.json`, `ProposalSynthesizer` adapter, `HeadlessPiSynthesizer` with fallback routing), 42 tests passing. Next: G3.
- 2026-12-25 — **G3 delivered**: Multi-artifact validator (`validate-artifact.ts`, skill frontmatter + extension syntax check) and sandbox smoke tester (`smoke.ts`), gate integrated, 48 tests passing. Next: G4.
- 2026-12-25 — **G4 delivered**: Global deployer (`deploy.ts` syncs to `~/.pi/agent/{skills,extensions}` + non-blocking notification broadcast), pruning lifecycle (`prune.ts` utility tracker), updated caps.yaml (min-gap 45m, 1 patch/cycle, 6 cycles/day), 50 tests passing. Full v2 Roadmap Delivered!
