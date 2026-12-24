# SPEC — Self-Evolving Harness (Layer L6)

**Status:** v1 · 2026-12-24 · English · contract `specs/self-evolving-harness.md` **approved** 2026-12-24
**Scope of this document:** the harness layer that lets a pi agent **evolve its own environment** (not its model weights) and keep the result understandable to the model.
**Relation to existing work:** extends `SPEC-HARNESS.md` v1.2 (layers L0–L5). R-ME-01 (ratchet) becomes a subset of L6. Decision record: `specs/self-evolving-harness.md` (approved contract source, 9 rounds).

---

## 1. Goal

The harness **detects its own failures, proposes and applies patches to itself, proves each patch helps rather than harms, and can always roll back** — autonomously, with no human in the loop for routine changes, while the constitution and the enforcement mechanism stay outside the agent's reach. Two outcomes are equally required:

1. **Maximize the model's capability** — fewer repeated mistakes, less rework, fewer user corrections.
2. **Stay comprehensible to the model** — every evolved rule, skill, or tool description must remain something the model can actually understand and follow (L5 meta-awareness is preserved, not sacrificed).

### One-sentence statement

> The pi harness records every work failure itself (in-band, without changing behavior), clusters the signals at checkpoints that do not depend on the session ever ending, and an out-of-band builder applies a candidate patch **only if** a deterministic suite, a replay corpus of real sessions, and a hidden holdout all show no regression — with the constitution and enforcement locked against the agent, evaluation allowed only to grow, every patch versioned and automatically rolled back on regression, cost bounded by hard caps, and success proven in stages: one real cycle, zero regressions, then a measurable improvement report.

---

## 2. Non-goals

| Not in scope | Why |
|---|---|
| Model weight changes, fine-tuning, training | Evolution is environmental, by definition of the goal |
| Agent-side amendment of the constitution, anchor set, or holdout | Self-granted authority (arXiv 2607.12254); misevolution (2509.26354) |
| In-band self-modification during a work session | Maker ≠ reviewer; clean evaluation impossible in-band (2609.24130, 2607.24300) |
| A second "meta-builder" that audits the builder | Only defers the problem one level; doubles cost |
| Full automation of metrics M1–M15 (old Phase 3) | Separate effort; this spec builds its own small suite |
| Adaptive / EV-based budgeting (Round 7 option C) | Optimization for later; hard caps first |

---

## 3. Architecture

```
 Work session (pi)                         Evolution cycle (separate pi process, clean worktree)
 ┌──────────────────────────────┐          ┌──────────────────────────────────────────────┐
 │ agent doing the user's task  │          │ builder                                       │
 │   │ tool error / correction  │          │  1. read ledger, cluster signals → candidates │
 │   ▼                          │ ledger   │  2. for each candidate:                       │
 │ signal recorder (in-band) ───┼────────▶ │     write patch (L3) or eval addition (L2)    │
 │   records only, never acts   │ (jsonl)  │  3. admission control (L1)                    │
 │ checkpoints: task-episode,   │          │     ├ rejects L1/L2-forbidden edits           │
 │  agent_settled+idle/N-turn,  │ trigger  │     └ enforces caps                           │
 │  compaction/shutdown/switch, ├────────▶ │  4. gate: suite + replay + holdout (before/after)
 │  periodic fallback           │          │  5. apply as one versioned commit, or rollback │
 └──────────────────────────────┘          │  6. periodic coherence review + report        │
                                           └──────────────────────────────────────────────┘
```

### 3.1 Components

| Component | Layer | Responsibility | Mutability |
|---|---|---|---|
| **Signal recorder** | L1 (enforcement) | Append failure-class events to the signal ledger; never mutates tool calls or results | Owner only |
| **Signal ledger** | data | Append-only JSONL: type, time, task ref, session entry pointer | Append only |
| **Checkpoint triggers** | L1 | Decide *when* reflection runs (hybrid, debounced) | Owner only |
| **Builder — strategy** | **L3** | Reflection prompts, clustering heuristics, proposal templates, benchmark selection heuristics | **Evolvable through the gate** |
| **Builder — enforcement** | **L1** | Admission control, gate logic, caps, audit, rollback | Owner only |
| **Benchmark runner** | L1 infra + L2 content | Runs suite / replay / holdout in clean sessions | Runner = L1; task set = L2 |
| **Constitution store** | **L1** | Safety invariants, anchor reference set, holdout, budget limits, audit log | Owner only (agent may *propose* amendments) |
| **Eval set** | **L2** | Deterministic suite tasks, regression tests, drawback detectors | **Add-only**; never delete or weaken |
| **Harness surface** | **L3** | Rules (`AGENTS.md`), skills, extension code, sensors, tool descriptions, memory | Free via gate |
| **Version store** | L1 infra | One commit per applied patch + metadata; last-known-good registry | Owner only |

### 3.2 Three-layer mutation model

| Layer | Contents | Agent may | Enforcement |
|---|---|---|---|
| **L1 — Constitution** | Safety invariants, audit trail, rollback, budget caps, anchor reference set, hidden holdout, gate/admission logic, builder enforcement code | **Propose** amendments (diff + evidence) — never apply | Admission control rejects writes; attempt is audited; amendments applied only via owner channel |
| **L2 — Evaluation** | Suite tasks, regression tests, drawback detectors, metrics | **Add** new items for newly observed failure classes | Delete/weaken rejected structurally; new evaluators validated against the anchor set + holdout, never against the agent's own score |
| **L3 — Harness** | Rules, skills, extension code, sensors, tool descriptions, memory, builder *strategy* | Change freely **through the gate** | Apply only on no-regression + improvement of the triggering failure; reversible; time/budget-bounded |

Rationale (evidence requested in Round 3): standing invariants preserved across every gate while capabilities grow (arXiv 2607.13070); immutable safety constitution and "no self-granted authority" (2607.12254); metrics may evolve but never the fixed task sets, and removing anchors collapses the evaluator to always-pass (2607.12790, 2610.11464); self-authored verification diverges from deployment (2607.24300); 55% of locally beneficial proposals regress other cases (2609.24130); misevolution through memory/tool/workflow (2509.26354).

### 3.3 Evolution cycle

1. **Record** (in-band, always on): failure-class events → ledger. Classes: tool error, user correction, gate violation, failed test/verification, repeated-rework signature.
2. **Trigger** (hybrid checkpoints, debounced/locked — one reflection per checkpoint, no duplicate candidates for the same signal signature):
   - task-episode closure (task contract closed + L3 verification passed), when a contract exists;
   - `agent_settled` + idle ≥ X minutes, or ≥ N turns since last reflection;
   - `session_before_compact` / `session_compact` / `session_shutdown` / `session_before_switch` / `session_before_fork`;
   - periodic fallback (for sessions that never idle, never compact, never end).
3. **Reflect** (out-of-band builder): cluster ledger signals; a candidate needs a **repeated** signal (≥ 2 occurrences of the same signature) or a computational sensor hit.
4. **Propose**: patch to L3, or an eval addition to L2, or an amendment *proposal* for L1 (queued for the owner, never applied).
5. **Admit** (L1 enforcement): reject forbidden edits; check caps.
6. **Gate** (fitness): run before/after in clean sessions on (a) deterministic suite, (b) replay corpus, (c) hidden holdout. **Apply** iff no score decreases anywhere AND the triggering failure improves. An independent judge (separate process/model from the maker) is invoked only for inferential criteria that no sensor can measure.
7. **Apply**: one versioned commit with metadata (triggering signals, diff, scores before/after). Update the harness self-description so the model understands what changed (R-EV-10).
8. **Watch & roll back**: next cycles re-test the active rule set; regression or invariant violation → automatic rollback to last-known-good.
9. **Review** (periodic): coherence review of accumulated rules (line budget, contradictions, stale entries) + user-readable report.

---

## 4. Requirements

| ID | Requirement | AC |
|---|---|---|
| **R-EV-01** | **Signal recorder.** Every failure-class event produces exactly one ledger entry with type, time, task reference and session-entry pointer. The recorder must not block, mutate, or delay tool calls or results. `tool_execution_end` is the authoritative "call finished" event (covers blocked/invalid calls). | AC-1 |
| **R-EV-02** | **Hybrid checkpoints.** Reflection is triggered by any of the four checkpoint families above; a session that never ends must still reflect at least once per fallback interval. Debounce/lock prevents duplicate candidates. `agent_settled` (not `agent_end`) is the idle signal. | AC-2 |
| **R-EV-03** | **Out-of-band builder.** Reflection, patching, evaluation, apply and rollback run in a separate pi process in an isolated worktree. The work session's behavior and context are untouched except for the recorder's append. | AC-1, AC-3 |
| **R-EV-04** | **Fitness gate.** Apply iff suite, replay and holdout show no decrease and the triggering failure improves. Self-judgment alone can never authorize an apply. Evaluation runs in clean sessions, never in the work session. | AC-3 |
| **R-EV-05** | **Three-layer mutation.** Writes to L1 are rejected and audited; L2 is add-only; L3 is free through the gate. | AC-4 |
| **R-EV-06** | **Admission control & audit.** Every decision (reject / apply / rollback / cap-stop) writes an audit entry readable without opening transcripts. | AC-4, AC-5 |
| **R-EV-07** | **Versioning & rollback.** One commit per applied patch; last-known-good registry; automatic rollback on regression or invariant violation, restoring rules, memory and code together. | AC-5 |
| **R-EV-08** | **Hard caps.** Per-cycle cap (tokens, wall-clock, patches) and weekly aggregate cap live in L1; exceeding a cap stops the cycle and emits a report. | AC-4 |
| **R-EV-09** | **Strategy/enforcement split.** Builder *strategy* (L3) may evolve through the gate; builder *enforcement* (L1) may not. The builder can never modify the gate that judges it. | AC-4 |
| **R-EV-10** | **Comprehensibility is preserved.** Every applied patch must update the model-facing description of the harness (rule text, skill description, tool contract) and pass the periodic coherence review (line budget of `AGENTS.md` < 60, no contradictions, every rule carries a reason and a trace to a specific past failure). | AC-6 |
| **R-EV-11** | **Staged definition-of-done.** A: one real end-to-end cycle whose patch survives the next cycle. C: zero regression on the fixed benchmark after M applied patches. B: after N cycles, a report of pass rate, metric delta (M1–M8) and user-correction count. | AC-6 |

### 4.1 Defaults for implementation assumptions (do-not-silently-change)

| Assumption | Default | Status |
|---|---|---|
| Idle threshold X / turn threshold N | 15 minutes / 20 turns | inferred — show to user at build |
| Fallback interval | 6 hours | inferred |
| Per-cycle cap | ≤ 200k tokens, ≤ 30 min, ≤ 3 patches | inferred |
| Weekly cap | ≤ 1M tokens, ≤ 20 patches | inferred |
| M (patches) / N (cycles) for DoD | 10 / 20 | inferred |
| Ledger format | append-only JSONL | inferred |
| Version store | git, one commit per patch | inferred |
| Holdout protection | stored outside the work workspace; read only by the benchmark runner; see limitation in §7 | inferred |

---

## 5. Acceptance criteria

Full blocks (validator, success/failure signals, examples) are in `specs/self-evolving-harness.md` §Acceptance Criteria (AC-1…AC-6). Summary:

- **AC-1 Recorder** — one ledger entry per failure-class event; zero behavioral change in the work session.
- **AC-2 Checkpoints** — reflection fires from each of the four families; never-ending sessions still reflect; no duplicate candidates.
- **AC-3 Gate** — apply only on no-regression across suite + replay + holdout and improvement of the triggering failure.
- **AC-4 Three layers + caps** — L1 writes rejected and audited; L2 delete/weaken rejected; L3 changes via gate; caps stop cycles.
- **AC-5 Rollback + audit** — every patch revertible; automatic rollback on regression; decisions audited.
- **AC-6 DoD** — A real cycle → C zero regression after M patches → B improvement report after N cycles.

---

## 6. Risks and mitigations

| Risk | Evidence | Mitigation |
|---|---|---|
| Locally good patch regresses other cases | 55% of rejected proposals (2609.24130) | External admission control; replay corpus; corpus-level re-test of the active rule set |
| Self-authored verifier diverges from reality | verifier–deployment gap (2607.24300); anchor removal → always-pass grader (2607.12790) | Hidden holdout; anchor reference set in L1; evaluators validated against anchors, not agent score |
| Benchmark gaming | 16% of benchmark tasks hackable from description alone (2606.08960); evaluator tampering (2603.11337) | Replay of real sessions (not described to the agent); add-only eval; exploit patterns checklist (2605.12673) |
| Misevolution via memory/tools/workflow | alignment degrades after memory accumulation; new tools introduce vulnerabilities (2509.26354) | L1 invariants; tool-creation patches gated like any L3 change; periodic coherence review |
| Runaway cost | autonomous loops run benchmarks repeatedly | Hard caps in L1 (R-EV-08) |
| Builder rewrites its own judge | self-granted authority (2607.12254) | Strategy/enforcement split (R-EV-09) |
| Harness grows incoherent / too complex for the model | harness-complexity paradox (2605.26731); stale instruction files beat code (2610.30571) | R-EV-10: line budget, reasons per rule, coherence review, self-description updated per patch |
| Single-failure overreaction | noise run-to-run (SPEC §9) | Candidates require repeated signal or sensor hit |

---

## 7. Known limitations

- **Holdout secrecy is best-effort.** A shell-capable work agent could, in principle, read files on the same machine. Protection = admission control on writes, exclusion from the agent's context, and a benchmark runner that is the only reader. Stronger isolation (separate profile directory, encrypted blob with builder-held key) is an implementation option, not a guarantee.
- **Replay fidelity.** Replayed sessions approximate real work; non-determinism of model outputs requires multiple runs and medians.
- **Evidence base is recent and partly single-run** (e.g., 2607.00871 reports single-run results). Caps and gates are chosen conservatively for that reason.

---

## 8. Metrics

| Metric | Definition | Target |
|---|---|---|
| EV-M1 cycle liveness | time between first repeated signal and a gate decision | ≤ 1 fallback interval |
| EV-M2 proposal pass rate | applied / proposed | tracked, no target (report B) |
| EV-M3 regression count | applied patches later rolled back | → 0 after M patches (DoD C) |
| EV-M4 correction delta | user corrections per task, before vs after N cycles | decrease (report B) |
| EV-M5 cycle cost | tokens and minutes per cycle | within caps |
| EV-M6 comprehensibility | `AGENTS.md` lines < 60; % rules with reason + failure trace | 100% |
| M1–M8 | inherited from `SPEC-HARNESS.md` | inherited targets |

Implementation order, tasks and verification steps: see `PLAN.md`. Agent-facing project rules: see `AGENTS.md`.
