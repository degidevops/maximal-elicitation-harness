# PLAN — Self-Evolving Harness (Layer L6)

**Status:** v1 · 2026-12-24 · English · contract approved 2026-12-24 — **EV-1 is the next step**
**Spec:** `SPEC.md` (requirements R-EV-01…R-EV-11, acceptance AC-1…AC-6) · **Contract:** `specs/self-evolving-harness.md`
**Rule of order:** EV-1 → EV-2 → EV-3 → EV-4. Each stage ends at a gate that must be observed before the next starts. Nothing is applied to the live harness before EV-3's rollback has been demonstrated.

---

## File layout (to be created)

```
.pi/extensions/signal-recorder.ts        # EV-1  in-band recorder + checkpoint triggers (L1 enforcement)
evolution/
  ledger/signals.jsonl                   #       append-only signal ledger (data)
  constitution/                          # L1    owner-only
    invariants.md                        #       safety invariants, checked by admission control
    anchors.yaml                         #       anchor reference set (expected outcomes, never edited by agent)
    caps.yaml                            #       per-cycle and weekly caps
    audit.jsonl                          #       decision log: reject / apply / rollback / cap-stop
  bench/                                 # L2    add-only
    suite/                               #       small deterministic tasks + graders
    replay/                              #       replay corpus derived from real session JSONL
    holdout/                             #       hidden holdout; only the runner reads it
  builder/                               #       the out-of-band process
    strategy/                            # L3    reflection prompts, clustering heuristics, proposal templates (evolvable)
    enforce/                             # L1    admission control, gate logic, caps, rollback (never evolvable)
    run-cycle.ts                         #       entry point: cluster → propose → admit → gate → apply|rollback → report
  reports/                               #       per-cycle and periodic reports (human-readable)
```

Constitution protection is **by admission control + separate ownership**, not by filesystem secrecy: `enforce/` and `constitution/` are read-only for the builder; the builder process runs with a profile that has no write path to them. The holdout lives outside the work workspace (see SPEC §7 limitation).

---

## Stage EV-1 — Signal recorder and checkpoints (R-EV-01, R-EV-02)

**Goal:** every failure-class event is recorded without changing the work session; reflection triggers work even for sessions that never end.

| # | Task | Output | Verified by |
|---|---|---|---|
| 1.1 | Define the ledger schema: `{ts, type, session_id, entry_ref, task_ref, signature}` with types `tool_error`, `user_correction`, `gate_violation`, `failed_check`, `rework` | `ledger/SCHEMA.md` | schema lint passes on a sample file |
| 1.2 | Implement `.pi/extensions/signal-recorder.ts`: subscribe to `tool_execution_end` (authoritative "call finished"), detect the five failure classes, append one entry per event | extension | unit test: N events → exactly N entries |
| 1.3 | Prove zero behavioral change: with the recorder on vs off, tool-call latencies and results are identical | test script | AC-1 validator: diff of two runs shows no change except ledger appends |
| 1.4 | Implement checkpoint triggers: task-episode closure, `agent_settled` + idle ≥ 15 min or ≥ 20 turns, `session_before_compact` / `session_compact` / `session_shutdown` / `session_before_switch` / `session_before_fork`, fallback every 6 h | extension | AC-2 validator: each family fires once in a scripted session; a never-ending session fires at fallback |
| 1.5 | Debounce/lock: one reflection per checkpoint; same signal signature never produces two candidates | extension + lock file | test: duplicate triggers within the window → one trigger |

**Gate EV-1:** a real work session produces a ledger with ≥ 1 entry per failure class observed, and at least three checkpoint families have fired across a day of use, with no observable change in the work session.
**Do not change silently:** idle threshold 15 min, 20 turns, fallback 6 h (inferred defaults).

---

## Stage EV-2 — Benchmark runner and evaluation set (R-EV-04 infrastructure, L2)

**Goal:** a deterministic way to answer "is the harness after patch P at least as good as before?" — before any patch exists.

| # | Task | Output | Verified by |
|---|---|---|---|
| 2.1 | Define the three eval sets: `suite/` (10–20 deterministic tasks with automated graders), `replay/` (≥ 20 excerpts of real session JSONL with expected tool-call outcomes), `holdout/` (≥ 10 tasks never shown in any context) | `bench/README.md` + tasks | counts meet minimums; graders run headless |
| 2.2 | Write `anchors.yaml`: reference inputs with known-correct outcomes used to validate any new grader | constitution | every grader passes anchors; a deliberately wrong grader fails anchors |
| 2.3 | Benchmark runner: runs a given harness configuration (git ref) in a **clean pi session** per task, records score per task and per failure class; multiple runs → median | `builder/run-bench.ts` | two runs of the same ref agree within noise band (define band from 3 runs) |
| 2.4 | Baseline: run the runner on the current harness, store as `reports/baseline.json` | report | baseline exists; per-task scores recorded |
| 2.5 | Add-only enforcement: a test that any change to `bench/` which deletes or weakens a task/grader is rejected by the admission checker | test | removing an anchor fails the check |

**Gate EV-2:** baseline recorded; runner reproducible within the noise band; anchors validate graders; add-only check demonstrably rejects a weakening.
**Noise band:** measured in 2.3, not assumed. Patches smaller than the band cannot pass the gate (they are "no evidence", not "improvement").

---

## Stage EV-3 — Builder: propose, admit, gate, apply, roll back (R-EV-03, R-EV-05…R-EV-09)

**Goal:** one real, safe, reversible cycle.

| # | Task | Output | Verified by |
|---|---|---|---|
| 3.1 | Builder entry point `run-cycle.ts`: separate pi process, isolated git worktree; reads ledger, clusters by signature; candidate requires ≥ 2 occurrences of a signature or a sensor hit | builder | test: single-occurrence signal → no candidate |
| 3.2 | Strategy module (L3, evolvable): reflection prompt that takes a cluster and produces a patch (L3 change), an eval addition (L2), or an amendment **proposal** (L1) | `builder/strategy/` | dry-run on a seeded ledger yields well-formed proposals |
| 3.3 | Admission control (L1): rejects writes outside the candidate's declared layer; rejects L2 delete/weaken; rejects any L1 write; checks caps from `caps.yaml`; every decision → `audit.jsonl` | `builder/enforce/admit.ts` | AC-4 validator: forged L1 patch → rejected + audited |
| 3.4 | Gate (L1): before/after runs on suite + replay + holdout in clean sessions; apply iff no task score decreases (beyond noise) AND the triggering signature's failure count decreases | `builder/enforce/gate.ts` | AC-3 validator: a patch that improves trigger but regresses one task → rejected |
| 3.5 | Apply: one commit per patch with metadata (signals, diff, scores before/after); update `last-known-good` registry; update the model-facing description (`AGENTS.md` entry or skill description) | `builder/enforce/apply.ts` | git log shows one commit with metadata; `AGENTS.md` updated |
| 3.6 | Watch + rollback: every later cycle re-tests the active rule set; regression or invariant violation → automatic rollback restoring rules, memory and code together | `builder/enforce/rollback.ts` | AC-5 validator: injected regression → rolled back within one cycle |
| 3.7 | Caps: per cycle ≤ 200k tokens, ≤ 30 min, ≤ 3 patches; weekly ≤ 1M tokens, ≤ 20 patches; exceeding → stop + report | `caps.yaml` + enforce | test: cap reached → cycle stops with audit entry |
| 3.8 | Strategy/enforcement separation test: builder strategy cannot import or write `enforce/` or `constitution/`; CI-style check | test | modifying gate logic from strategy path fails |

**Gate EV-3 (DoD A):** one real end-to-end cycle: a repeated signal from a real session → candidate → admitted → gated → applied → still active after the next cycle's re-test. Also demonstrated: one rejected patch (regression), one automatic rollback (injected), one cap-stop.

---

## Stage EV-4 — Staged definition-of-done and reporting (R-EV-10, R-EV-11)

| # | Task | Output | Verified by |
|---|---|---|---|
| 4.1 | Periodic coherence review: `AGENTS.md` < 60 lines; every rule has a reason and a trace to a past failure; contradictions and stale entries flagged | `builder/strategy/coherence.ts` (strategy, gated) | report lists flagged rules; line budget holds |
| 4.2 | Report generator per cycle and per week: proposals, pass rate, rollbacks, cap stops, cycle cost, per-failure-class counts before/after | `reports/` | report readable without transcripts |
| 4.3 | Metrics wiring: EV-M1…EV-M6 from SPEC §8 + M1–M8 inherited from `SPEC-HARNESS.md` | `reports/metrics.json` | values present for each cycle |
| 4.4 | DoD C validation: after M = 10 applied patches, fixed-benchmark score ≥ baseline on every task | report | zero regressions recorded |
| 4.5 | DoD B validation: after N = 20 cycles, report pass rate, M1–M8 delta, user-correction delta | report | report delivered; no target imposed, only measurement |

**Gate EV-4:** DoD C and DoD B reports exist and are derived from the audit log, not from transcripts.

---

## Requirement → stage trace

| Req | EV-1 | EV-2 | EV-3 | EV-4 |
|---|---|---|---|---|
| R-EV-01 recorder | ● | | | |
| R-EV-02 checkpoints | ● | | | |
| R-EV-03 out-of-band builder | | | ● | |
| R-EV-04 fitness gate | | infra ● | ● | |
| R-EV-05 three layers | | ● (L2 add-only) | ● | |
| R-EV-06 admission + audit | | | ● | |
| R-EV-07 versioning + rollback | | | ● | |
| R-EV-08 caps | | | ● | |
| R-EV-09 strategy/enforcement split | | | ● | |
| R-EV-10 comprehensibility | | | ● (per patch) | ● (review) |
| R-EV-11 staged DoD | | | A ● | C, B ● |

---

## Risks specific to implementation

| Risk | Mitigation in plan |
|---|---|
| Holdout readable by a shell-capable agent | admission control + clean-session runner as sole reader; option: separate profile dir / encrypted blob with builder-held key (SPEC §7) |
| Replay non-determinism | multiple runs → median; noise band measured in 2.3 |
| Benchmark gaming via described tasks | holdout never described; replay uses real transcripts; exploit-pattern checklist in gate |
| Builder strategy drifts incoherent | coherence review (4.1) is itself gated; line budget ratchet from Fase 0 reused |
| Cost overrun during EV-3 testing | caps enforced from 3.3 onward, before any real apply |

---

## Implementation assumptions (approved as defaults 2026-12-24 — report at build, never change silently)

1. Caps: 200k tokens / 30 min / 3 patches per cycle; 1M tokens / 20 patches weekly.
2. Thresholds: idle 15 min, 20 turns, fallback 6 h.
3. M = 10 applied patches (DoD C), N = 20 cycles (DoD B).
4. Ledger = append-only JSONL; version store = git, one commit per patch.
5. Holdout location: outside the work workspace; exact path chosen at EV-2.

## Definition of done for this plan

EV-3 gate (DoD A) observed on a real cycle, EV-4 gates C and B reported. Anything less is "in progress", not "done".
