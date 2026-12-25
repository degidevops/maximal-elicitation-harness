# ADR-001: Global Autonomous Self-Evolution Engine with LLM Synthesis

- **Status**: Approved (2026-12-25 via Grill session)
- **Deciders**: Owner (@degidevops) & Assistant
- **Scope**: mcness v2 (Global Autonomous Evolution)

## Context and Problem Statement
mcness v1 established a working 3-layer self-evolution harness (L1 constitution, L2 add-only bench, L3 free mutation) with in-band signal recording, out-of-band watcher daemon, admission gates, and automatic rollback. However, v1 had three critical limitations:
1. It operated strictly locally within the `mcness` project workspace.
2. The proposal synthesis (`strategy/propose.ts`) relied on static heuristic templates rather than dynamic LLM reasoning.
3. Mutations were limited to `AGENTS.md` rules and helper configs, incapable of generating full pi skills, runtime extensions, or custom tools based on failure reflection.

## Decision Drivers
- Zero interruption to active work sessions (maker ≠ reviewer).
- Zero pollution of user application repositories with evolution scaffolding.
- Full expressive power to fix root causes via Rules, Skills, or Extensions.
- Crash safety before deployment; pruning lifecycle for dead/ineffective artifacts.
- Cost/quota protection without truncated token generation.
- Resilience against provider outages via fallback model routing.

## Considered Options
- Architecture: A) Dedicated global dir `~/.mcness/`; B) Hybrid: global ledger + central git repo synced to `~/.pi/agent/`; C) Per-project ledger.
- Proposal Synthesis: A) `pi -p` headless; B) Direct API/HTTP fetch; C) Swarm sub-agents.
- Mutation Scope: A) Autonomous selection (Rules, Skills, Extensions); B) Escalation ladder; C) Text-only rules/skills.
- Safety Gate: A) Static syntax check only; B) Static check + isolated headless `pi -p` smoke test; C) LLM self-testing.
- Session Sync: A) Soft system notification + auto-load on new sessions; B) Silent sync; C) Strict shutdown-only staging.
- Budgeting: A) Hard token caps with risk of truncation; B) Watchdog ceiling + primary/fallback model routing + strict cycle rate limiting.

## Decision Outcome
Chosen Option Set: **Hybrid Git Hub + Headless Adapter + Autonomous Scope + Smoke Gate + Pruning Lifecycle + Primary/Fallback Model Routing**.

### Key Decisions
1. **Global Hybrid Architecture**:
   - Runtime signals from any directory append to global ledger `~/.mcness/signals.jsonl`.
   - The central `mcness` git repo remains the single source of truth for benchmark evaluations, mutation commits, and history.
   - Applied artifacts sync to `~/.pi/agent/skills/<name>/` and `~/.pi/agent/extensions/<name>/`.

2. **Synthesis Mechanism**:
   - Builder invokes headless `pi -p` with an adapter pattern (`ProposalSynthesizer` interface) to allow future drop-in migration to `pi-swarm-suite`.

3. **Autonomous Artifact Target**:
   - LLM dynamically chooses the best artifact medium:
     - `AGENTS.md` (instructional / prompt rules)
     - `skills/<name>/SKILL.md` (procedural / domain workflows)
     - `extensions/<name>/index.ts` (programmatic runtime tools / hooks)

4. **Two-Stage Safety Lifecycle**:
   - **Pre-deploy Gate**: Static syntax check + headless `pi -p --extension` smoke test in an isolated temporary directory.
   - **Post-deploy Pruning**: Unused or ineffective artifacts are evaluated across cycles and pruned or refined automatically.

5. **Soft Notification**:
   - Active sessions receive a non-blocking system note (`[mcness] New skill/extension deployed. /reload to activate`). New sessions load artifacts automatically.

6. **Model Routing & Protective Bounds**:
   - Configurable model list with fallback array (`primary` + `fallbacks`).
   - Token watchdog at 500k tokens per cycle (cancels runaway loops without preemptive truncation).
   - Maximum wall-clock time: 15 minutes per cycle.
   - Anti-storm minimum gap: 45 minutes between cycles.
   - Maximum 1 candidate patch applied per cycle; maximum 6 successful cycles per day.

## Consequences
- **Positive**: Clean separation of concerns; full-system evolvability across all user projects; no syntax-broken extensions in runtime; model failures trigger automatic fallback.
- **Negative / Risks**: Headless `pi -p` consumes CLI execution time; requires maintaining sync state between `mcness` repo and `~/.pi/agent/`.
