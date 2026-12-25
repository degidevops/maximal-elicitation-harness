# PLAN.md — mcness v2 Implementation Plan & Roadmap

Roadmap for delivering the Global Autonomous Multi-Artifact Evolution Engine.

---

## 1. Stage Breakdown & TODO Roadmap

### Stage G1: Global Ledger & Path Abstraction
- [x] Refactor `.pi/extensions/signal-recorder/index.ts` to log to `~/.mcness/signals.jsonl` (with fallback to local ledger if env specified).
- [x] Symlink / install signal recorder to `~/.pi/agent/extensions/mcness-recorder/` so it records in all terminal directories.
- [x] Update `watch-core.ts` and `watch.ts` to read default ledger from `~/.mcness/signals.jsonl`.
- [x] Verify unit tests for global path resolution and permission handling.

### Stage G2: Model Routing & LLM Proposal Synthesizer
- [ ] Create `evolution/constitution/models.json` with primary model and fallback array.
- [ ] Create `evolution/builder/strategy/propose-llm.ts`:
  - Build prompt containing clustered error signature, logs, and current harness catalog.
  - Execute `pi -p` in headless mode targeting primary model.
  - Catch timeouts/rate-limits and automatically iterate through fallbacks.
  - Validate and parse structured JSON proposal.
- [ ] Implement `ProposalSynthesizer` interface to enable seamless future adapter swap for `pi-swarm-suite`.
- [ ] Add unit tests simulating model fallback and JSON parsing recovery.

### Stage G3: Multi-Artifact Target Generator & Validator
- [ ] Add target support for:
  - Rules: `AGENTS.md`
  - Skills: `evolution/artifacts/skills/<name>/SKILL.md`
  - Extensions: `evolution/artifacts/extensions/<name>/index.ts`
- [ ] Implement `enforce/validate-artifact.ts`:
  - Skill frontmatter schema check.
  - Extension syntax validation (`node --check`).
- [ ] Create `enforce/smoke.ts`:
  - Spin up isolated temporary sandbox (`mkdtempSync`).
  - Run `pi -p --extension <candidate> "ping"` to prove zero-crash loading.
- [ ] Update evaluation gate (`enforce/gate.ts`) to require passing deterministic benchmarks AND the smoke test.

### Stage G4: Global Deployer & Pruning Lifecycle
- [ ] Create `enforce/deploy.ts`:
  - Atomic copy/sync of approved skills to `~/.pi/agent/skills/<name>/`.
  - Atomic copy/sync of approved extensions to `~/.pi/agent/extensions/<name>/`.
  - Write non-blocking notification file/broadcast for live sessions.
- [ ] Create `enforce/prune.ts`:
  - Track artifact utility metrics (EV-M7).
  - Decommission dead or regression-inducing skills/extensions after $K$ cycles.
- [ ] Update caps in `evolution/constitution/caps.yaml` (min-gap 45m, max 1 patch/cycle, max 6 cycles/day).

---

## 2. Gate Criteria per Stage

- **Gate G1**: Sinyal dari sesi pi di luar folder harness (misal di `/data/data/com.termux/files/home/`) otomatis masuk ke `~/.mcness/signals.jsonl`.
- **Gate G2**: Synthesizer berhasil mengembalikan proposal terstruktur saat model primer dipaksa gagal (simulasi fallback).
- **Gate G3**: Proposal extension cacat sintaks/crash otomatis ditolak oleh smoke test, sedangkan proposal valid lolos gate.
- **Gate G4**: Skill baru yang berhasil diuji di mcness otomatis muncul dan terbaca di `~/.pi/agent/skills/`.

---

## 3. Implementation Order

1. **G1** (Fondasi global) $\rightarrow$ 2. **G2** (Koneksi LLM & Fallback) $\rightarrow$ 3. **G3** (Dukungan Skills/Extensions & Smoke Test) $\rightarrow$ 4. **G4** (Deployer Global & Pruning)
