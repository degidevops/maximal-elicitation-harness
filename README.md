# mcness — Self-Evolving Coding Agent Harness

**mcness** adalah harness self-evolving untuk coding agent berbasis `pi`. Sistem ini merekam jejak eksekusi dan error kerja, lalu secara *out-of-band* menyintesis, menguji, dan menerapkan perbaikan pada lingkungannya sendiri (rule, prompt, konfigurasi, extension) tanpa regresi dan di bawah konstitusi yang terkunci (L1).

> **Core Principle**: Evolusi lingkungan (bukan bobot model), maker ≠ reviewer, konstitusi tidak bisa mengamandemen dirinya sendiri secara otonom, dan instruksi tetap dapat dipahami model (`AGENTS.md` $\le 60$ baris).

---

## 3-Layer Mutation Model

Sesuai arXiv:2512.18552 dan spesifikasi di `SPEC.md`:
- **L1 (Constitution & Enforce)**: *Owner-only locked*. Aturan dasar, admission limits (`caps.yaml`), evaluasi gerbang, dan rollback. Model dan builder tidak memiliki hak tulis di sini.
- **L2 (Benchmark Suite)**: *Add-only*. Dataset benchmark (`suite/`, `replay/`, `holdout/`) dan anchor kebenaran. Task atau anchor tidak boleh dihapus atau dilemahkan.
- **L3 (Free Mutation / Target Evolusi)**: Rule model (`AGENTS.md`), helper scripts, konfigurasi, dan pi extensions. Dimutasi oleh builder out-of-band melalui evaluasi gerbang ketat (*zero regression*).

---

## Arsitektur & Komponen

1. **In-Band Signal Recorder (`.pi/extensions/signal-recorder/`)**:
   - Berjalan transparan di dalam sesi kerja pi.
   - Perekam pasif (notification-only, mengembalikan `undefined` pada seluruh hook).
   - Menangkap sinyal `tool_error`, `user_correction`, `failed_check`, `rework`, dan 5 famili `checkpoint` (`episode`, `idle`, `turns`, `session`, `fallback`).
   - Menyimpan ke append-only ledger `evolution/ledger/signals.jsonl`.

2. **Out-of-Band Watcher Daemon (`evolution/builder/watch.ts` & `watch-core.ts`)**:
   - Berjalan di background di luar sesi coding interaktif.
   - Memantau ledger secara inkremental tanpa membebani sistem.
   - Terpicu secara otomatis oleh checkpoint `idle` (15m), `turns` (20 turns), atau `fallback` (6h).
   - Memiliki anti-storm rate limit (min-gap 30m) dan locking eksklusif (`watch.lock`, `cycle.lock`).
   - Auto-spawn secara detached dan idempotent saat sesi pi dimulai via `session_start`.

3. **Deterministic Benchmark Runner (`evolution/builder/run-bench.ts`)**:
   - Menjalankan suite pengujian deterministik (`suite/`, `replay/`, `holdout/`).
   - Menghitung pass rate, skor absolut, dan baseline noise band.

4. **Evolution Pipeline (`evolution/builder/run-cycle.ts`)**:
   - **Clustering (`cluster.ts`)**: Mengelompokkan sinyal error berulang ($\ge 2$ kali).
   - **Strategy Proposal (`strategy/propose.ts`)**: Menyintesis proposal perbaikan L3.
   - **Admission Control (`enforce/admit.ts`)**: Memfilter pelanggaran L1/L2 dan batas kuota `caps.yaml`.
   - **Evaluation Gate (`enforce/gate.ts`)**: Menolak kandidat jika menyebabkan penurunan skor atau regresi pada task manapun.
   - **Atomic Apply & Rollback (`enforce/apply.ts`, `enforce/rollback.ts`)**: Menerapkan patch dengan commit metadata terstruktur atau me-rollback jika terjadi anomali.

5. **Coherence Review & Report (`strategy/coherence.ts`, `report.ts`)**:
   - Menjaga kepatuhan `AGENTS.md` terhadap batas baris dan kejelasan alasan (*Reason trace*).
   - Menghitung metrik EV-M1 s/d EV-M6 dan melacak kemajuan Definition of Done (DoD A, C, B).

---

## Perintah Kerja

```bash
# Menjalankan seluruh test suite (33 unit & integration tests)
node --test .pi/extensions/signal-recorder/test/ evolution/bench/test/ evolution/builder/test/

# Menjalankan benchmark runner deterministik
node evolution/builder/run-bench.ts

# Menjalankan satu siklus evolusi manual (dry-run mode)
node evolution/builder/run-cycle.ts

# Memeriksa status watcher out-of-band
node evolution/builder/watch.ts --if-due
```

---

## Pointers Dokumen
- **Spesifikasi Lengkap**: `SPEC.md`
- **Rencana & Kriteria DoD**: `PLAN.md`
- **Kontrak Konstitusi**: `specs/self-evolving-harness.md`
- **Ledger Schema**: `evolution/ledger/SCHEMA.md`
- **Status & Handoff**: `HANDOFF.md`
