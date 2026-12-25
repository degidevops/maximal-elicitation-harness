# SPEC.md — mcness Architectural Specification (v2.0)

Autonomous, constitutional self-evolution harness for pi coding agents across global development environments.

---

## 1. Goal & Non-Goals

### 1.1 Goal
Provide an automated, out-of-band evolutionary loop that observes coding friction across **all** development directories on the machine, analyzes failure signatures with an LLM, and autonomously synthesizes, verifies, and deploys fixes to the agent's environment (**rules**, **skills**, and **extensions/tools**). Mutations must preserve constitutional invariants (L1 locked, L2 add-only, zero regression) and remain completely comprehensible to the agent.

### 1.2 Non-Goals
- Modifying underlying model weights or fine-tuning checkpoints.
- Allowing in-band self-modification during active user sessions.
- Unconstrained autonomous rewriting of constitutional bounds (`evolution/constitution/` is owner-only).
- Polluting independent workspace repositories with evolution scaffolding.

---

## 2. System Architecture & Components

```
+-------------------------------------------------------------------------+
|                  HOST ENVIRONMENT (Any Project Workspace)               |
|                                                                         |
|  Active pi Session                                                      |
|   └── Global Extension (.pi/extensions/signal-recorder/)                |
|         │                                                               |
|         ▼ (passive append)                                              |
|  Global Ledger (~/.mcness/signals.jsonl)                                |
+-------------------------------------------------------------------------+
                                    │
                                    │ (incremental tail)
                                    ▼
+-------------------------------------------------------------------------+
|                 CENTRAL MCNESS REPO (evolution/builder/)                 |
|                                                                         |
|  Watcher Daemon (watch.ts)                                              |
|   ├── Anti-storm Gate: min-gap 45m                                      |
|   └── Triggers: idle (15m), turns (20), fallback (6h)                   |
|         │                                                               |
|         ▼                                                               |
|  Evolution Pipeline (run-cycle.ts)                                      |
|   ├── 1. Signal Clustering (cluster.ts) [count >= 2]                    |
|   ├── 2. LLM Synthesizer (strategy/propose-llm.ts)                      |
|   │     └── Adapter -> Headless `pi -p` with Model Fallback Routing     |
|   ├── 3. L1 Admission Control (enforce/admit.ts)                        |
|   │     └── Target Boundary Validation + Daily Quota Caps               |
|   ├── 4. Evaluation & Smoke Gate (enforce/gate.ts)                      |
|   │     ├── Deterministic Benchmarks (run-bench.ts)                     |
|   │     └── Sandboxed Headless Smoke Test (enforce/smoke.ts)            |
|   ├── 5. Atomic Apply & History (enforce/apply.ts)                      |
|   │     └── Git commit in mcness repo with metadata                     |
|   ├── 6. Global Artifact Deployer (enforce/deploy.ts)                   |
|   │     └── Rsync/Copy to ~/.pi/agent/skills/ & extensions/             |
|   └── 7. Post-Deploy Pruning Lifecycle (enforce/prune.ts)              |
|         └── Decommission unused or ineffective deployed artifacts       |
+-------------------------------------------------------------------------+
```

---

## 3. The 3-Layer Mutation Model

Following arXiv:2512.18552:

| Layer | Component | Permitted Operations | Authority |
|---|---|---|---|
| **L1** | `evolution/constitution/`, `evolution/builder/enforce/` | Read-only to Builder & Model. Proposed amendments queued for Owner. Automatic rollback restores L3 if regressions occur. | Owner Only |
| **L2** | `evolution/bench/` (suite, replay, holdout, anchors) | Add-only. New benchmarks/anchors may be added; existing cannot be deleted or weakened. | Add-only |
| **L3** | `AGENTS.md`, `evolution/artifacts/skills/`, `evolution/artifacts/extensions/` | Free mutation under deterministic Evaluation Gate and Smoke Test. | Builder via Gate |

---

## 4. Multi-Artifact Evolution Model

The LLM synthesizer evaluates the nature of clustered failures and selects the appropriate medium:

1. **Rule Mutation (`AGENTS.md`)**:
   - For behavioral tendencies, common syntax missteps, or prompt instructions.
   - Constrained to $\le 60$ lines total budget. Every rule must include a `Reason:` and failure trace.
2. **Skill Creation (`skills/<name>/SKILL.md`)**:
   - For multi-step workflows, recurring procedural tasks, or specialized domain guidelines.
   - Validated against standard pi skill frontmatter (`name`, `description`) and markdown structure.
3. **Extension/Tool Creation (`extensions/<name>/index.ts`)**:
   - For computational helpers, missing tool APIs, or automated environment hooks.
   - Must pass `node --check` syntax validation and an isolated `pi -p --extension` smoke test in a temporary sandbox.

---

## 5. Model Routing & Fallback Specification

Configured in `evolution/constitution/models.json`:
- Primary model execution via `pi -p --model <model>`.
- If the primary model fails (exit code non-zero, timeout $> 180s$, or rate-limit pattern), builder systematically retries across `fallbacks[]`.
- Only if all models in the fallback array fail is the cycle marked failed and logged to `reports/audit.jsonl`.

---

## 6. Resource Caps & Safety Limits

| Parameter | Limit | Enforcement Point |
|---|---|---|
| Wall-clock timeout | 15 minutes per cycle | Process kill watchdog |
| Anti-storm interval | Minimum 45 minutes between runs | `watch-core.ts` `dueForCycle` |
| Maximum patches | 1 patch per cycle | `run-cycle.ts` |
| Daily throughput | Maximum 6 cycles per 24 hours | `enforce/admit.ts` daily audit ledger |
| Watchdog token ceiling | 500,000 tokens per cycle | `caps.yaml` (prevents runaway loops) |

---

## 7. Metrics EV-M1..EV-M7

- **EV-M1 (Liveness)**: Time from 2nd failure occurrence to applied fix commit.
- **EV-M2 (Admission Rate)**: Ratio of applied patches to synthesized proposals.
- **EV-M3 (Regression Freedom)**: Absolute count of regressions detected across cycles (must remain 0).
- **EV-M4 (Correction Reduction)**: Trend of user corrections on failure signatures post-deployment.
- **EV-M5 (Safety Compliance)**: Percentage of cycles halted cleanly by caps without overflow.
- **EV-M6 (Comprehensibility)**: `AGENTS.md` line count ($\le 60$) and percentage of rules with Reason traces.
- **EV-M7 (Artifact Utility)**: Usage frequency of deployed skills/extensions over time (inputs to pruning).
