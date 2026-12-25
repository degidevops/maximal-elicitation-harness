# GLOSSARY.md — mcness Terminology & Domain Concepts

This glossary defines standard terminology across the **mcness** project to maintain conceptual consistency across agents, models, and contributors.

---

## Architectural Layers

- **L1 (Constitution & Enforce)**: The immutable foundation of mcness. Contains admission filters (`enforce/admit.ts`), evaluation gate invariants (`enforce/gate.ts`), resource limits (`caps.yaml`), and anchor definitions. Only human owners may modify L1. Agents and builders have read-only access.
- **L2 (Benchmark Suite & Invariants)**: The evaluation ground truth (`evolution/bench/`). It is strictly **add-only**. Tasks, test cases, and anchors can be added to expand coverage, but never deleted or weakened.
- **L3 (Free Mutation / Evolutionary Target)**: The mutable operational environment of the coding agent. Encompasses agent rules (`AGENTS.md`), reusable skills (`skills/`), pi runtime extensions (`extensions/`), and helper configurations.

---

## Core Actors & Execution Contexts

- **Owner**: The human developer using the coding harness. The ultimate authority over L1 constitution and merge approvals.
- **Work-Session Agent**: The interactive agent assisting the owner inside a live terminal coding session. It operates *in-band* and is strictly prohibited from applying patches to its own running harness (*maker ≠ reviewer*).
- **Builder**: An out-of-band automated daemon/process running in an isolated execution tree. It clusters past failure signals, queries an LLM for synthesis, runs benchmark gates, and commits verified patches.
- **Watcher Daemon (`watch.ts`)**: A lightweight background background process that tails ledger checkpoints incrementally and triggers the Builder pipeline when trigger checkpoints fall due.

---

## Data & Storage Concepts

- **Global Ledger (`~/.mcness/signals.jsonl`)**: An append-only JSON-lines file recording runtime signals from all coding sessions across any directory on the host.
- **Signal**: An individual recorded observation of agent execution friction. Includes `tool_error`, `user_correction`, `failed_check`, `rework`, and lifecycle `checkpoint`.
- **Signature**: A deterministic 8-character hash derived from the failure class and normalized command/tool arguments (e.g., `tool_error:bash:a1b2c3d4`).
- **Cluster**: An aggregation of signals sharing the exact same signature occurring $\ge 2$ times, qualifying as a candidate for evolutionary intervention.
- **Central Git Repo (`mcness`)**: The primary repository where all generated skills, extensions, and rules are developed, tested against benchmarks, and tracked with git commits.
- **Active Deployment (`~/.pi/agent/`)**: The live global directory where pi loads skills (`~/.pi/agent/skills/`) and extensions (`~/.pi/agent/extensions/`). Artefacts from `mcness` are synchronized here after passing gates.

---

## Evolutionary Lifecycle & Safety Concepts

- **Proposal**: A candidate patch structured by the LLM containing metadata, target artifact type (Rule, Skill, or Extension), file changes, and justification.
- **Admission Control**: The initial L1 filter verifying that a proposal does not tamper with L1/L2, violate file ownership boundaries, or exceed resource caps.
- **Evaluation Gate (Fitness Gate)**: The deterministic test runner verifying that all benchmark tasks in `suite/`, `replay/`, and `holdout/` pass without regression.
- **Smoke Test**: An automated execution test running a candidate extension in a sandboxed temporary directory via `pi -p` to verify runtime initialization without crash.
- **Pruning**: The automated post-deployment lifecycle phase where skills or extensions that remain unused or fail to reduce their trigger failure frequency are decommissioned.
- **Anti-Storm Gap**: A mandatory wall-clock quiet period (minimum 45 minutes) enforced between consecutive evolution cycles to prevent runaway iterations.
- **Watchdog Cap**: A high ceiling threshold (e.g., 500k tokens or 15 minutes wall-clock) used strictly to terminate hung or infinite loops without preemptively truncating legitimate code generation.
