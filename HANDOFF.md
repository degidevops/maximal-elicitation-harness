# HANDOFF.md — mcness (Self-Evolving Coding Agent Harness)

Dokumen serah terima status pengembangan dan petunjuk kelanjutan proyek **mcness**.

---

## 1. Status Terkini (Pivot ke mcness)

Repositori ini telah dibersihkan secara penuh dari artefak lama (legacy elicitation/interview) dan difokuskan **100% murni pada Self-Evolving Harness**.

- **Nama Project & Remote Git**: `mcness` (`https://github.com/degidevops/mcness.git`)
- **Branch**: `main`
- **Total Test Suite**: **33 / 33 tests passing** via `node --test`
  - Extension Signal Recorder: 11 tests
  - Benchmark & L2 Add-Only: 2 tests
  - Builder Pipeline & Coherence: 13 tests
  - Watcher Daemon & Locking: 7 tests
- **Baseline Benchmark**: 5 tasks (pass rate 1.0, score 1.0, noise band 0.0)
  - `suite-ev-01-signal-classifier`
  - `suite-hm-01-agents-ratchet`
  - `suite-mc-01-self-evolution-contract`
  - `replay-events`
  - `holdout-invariants`

---

## 2. Struktur Repositori Terkini

```
.
├── .gitignore
├── .pi/
│   └── extensions/
│       └── signal-recorder/      # In-band recorder pasif (EV-1)
├── AGENTS.md                     # Aturan harness model-facing (ratchet <= 60 baris)
├── HANDOFF.md                    # Dokumen ini
├── PLAN.md                       # Roadmap implementasi & kriteria DoD
├── README.md                     # Ringkasan arsitektur & panduan eksekusi
├── SPEC.md                       # Spesifikasi arsitektural L6 self-evolution
├── evolution/
│   ├── bench/                    # L2 add-only benchmark suite, replay, holdout
│   ├── builder/                  # Out-of-band builder, strategy, enforce, watcher
│   ├── constitution/             # L1 locked anchors.yaml, caps.yaml
│   ├── ledger/                   # SCHEMA.md & signals.jsonl
│   └── reports/                  # Baseline, metrics, audit, DoD reports
└── specs/
    └── self-evolving-harness.md  # Kontrak konstitusi approved
```

---

## 3. Tahap & Definition of Done (DoD)

Kode implementasi pipeline telah lengkap sepenuhnya (EV-1 s/d EV-4 + Watcher Daemon). Siklus selanjutnya berjalan otomatis secara akumulatif seiring penggunaan harness:

- **DoD A (Real Cycle Observation)**: Mengamati satu siklus evolusi nyata di mana error kerja berulang diakumulasi, menghasilkan proposal, lolos evaluasi gerbang, dan diterapkan tanpa regresi.
- **DoD C (Stability Milestone)**: $M = 10$ patch berurutan diterapkan tanpa adanya regresi atau rollback.
- **DoD B (Maturity Milestone)**: $N = 20$ siklus evolusi penuh teramati dengan perbaikan metrik keterbacaan dan penurunan tingkat error.

---

## 4. Cara Menjalankan & Memverifikasi

```bash
# 1. Jalankan seluruh unit & integration test
node --test .pi/extensions/signal-recorder/test/ evolution/bench/test/ evolution/builder/test/

# 2. Jalankan benchmark suite
node evolution/builder/run-bench.ts

# 3. Jalankan watcher secara manual dalam mode periksa
node evolution/builder/watch.ts --if-due --dry-run
```
