# HANDOFF.md — mcness (Global Autonomous Evolution Engine)

Status serah terima arsitektur dan dokumentasi untuk pengembangan **mcness v2 (Global Autonomous Self-Evolution)**.

---

## 1. Status Sesi Saat Ini

- **Sesi Grill**: Selesai 100% dan seluruh keputusan desain telah disepakati.
- **Dokumen Keputusan & Spesifikasi**:
  - `docs/decisions/0001-global-autonomous-llm-engine.md` (ADR lengkap hasil interview)
  - `docs/GLOSSARY.md` (Kamus istilah standar konsep L1/L2/L3, actor, dan lifecycle)
  - `docs/proposals/0001-autonomous-global-evolution.md` (Proposal teknis v2)
  - `SPEC.md` (Spesifikasi arsitektural v2 — model routing, smoke test sandbox, multi-artifact)
  - `PLAN.md` (Roadmap implementasi 4 tahap G1 s/d G4)
- **Kondisi Test Suite v1 Saat Ini**: **42 / 42 tests passing cleanly**.
- **Stage G2 Delivered**:
  - `evolution/constitution/models.json` (primary + fallback array + timeout).
  - `evolution/builder/strategy/synthesizer-interface.ts` (`ProposalSynthesizer` interface).
  - `evolution/builder/strategy/prompt.ts` (autonomous evolution synthesis prompt).
  - `evolution/builder/strategy/propose-llm.ts` (`HeadlessPiSynthesizer` with automated fallback routing & JSON recovery).
  - Integrated into `run-cycle.ts`.
  - 42 tests passing cleanly. Next: G3 (Multi-Artifact Target Generator & Smoke Test Sandbox).

---

## 2. Peta Kerja Tahap Berikutnya (Roadmap G1–G4)

Jika sesi ini terputus atau model berganti, agent berikutnya harus melanjutkan secara berurutan sesuai `PLAN.md`:

1. **Tahap G1: Global Ledger & Path Abstraction**
   - Mengarahkan `signal-recorder` ke ledger terpusat `~/.mcness/signals.jsonl`.
   - Menginstall/menautkan extension recorder ke `~/.pi/agent/extensions/` agar merekam dari semua direktori coding.
   - Menyesuaikan `watch-core.ts` & `watch.ts` untuk membaca ledger global secara default.

2. **Tahap G2: Model Routing & LLM Synthesizer**
   - Membuat `evolution/constitution/models.json` (primary + fallbacks).
   - Membangun `strategy/propose-llm.ts` yang memanggil `pi -p` headless dengan auto-fallback jika model primer down/timeout.
   - Menyiapkan antarmuka `ProposalSynthesizer` untuk integrasi masa depan ke `pi-swarm-suite`.

3. **Tahap G3: Multi-Artifact Target & Sandboxed Smoke Test**
   - Menambahkan generator dan validator untuk `skills/` dan `extensions/`.
   - Membangun `enforce/smoke.ts` (menjalankan `pi -p --extension` di folder temp untuk membuktikan tidak ada runtime crash).

4. **Tahap G4: Global Deployer & Pruning Lifecycle**
   - Membangun `enforce/deploy.ts` (sync artefak yang lolos gate ke `~/.pi/agent/skills/` dan `~/.pi/agent/extensions/`).
   - Membangun `enforce/prune.ts` (siklus pembersihan artefak mati/tidak berguna).
   - Memperbarui `caps.yaml` (min-gap 45m, max 1 patch/cycle, max 6 cycles/day).

---

## 3. Perintah Verifikasi Cepat

```bash
# Jalankan seluruh test suite yang ada
node --test .pi/extensions/signal-recorder/test/ evolution/bench/test/ evolution/builder/test/

# Jalankan benchmark deterministik
node evolution/builder/run-bench.ts
```
