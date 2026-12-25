# HANDOFF — status proyek & cara lanjut

**Proyek:** Spesifikasi & prototype harness "maksimal-elicitation" (harness yang
mengeluarkan kapabilitas model agent secara maksimal, dengan gerbang reverse
prompting + grounding anti-hallucination).

**File di folder ini:**
- `SPEC-HARNESS.md` — dokumen spesifikasi kebutuhan (draf **v1.2**, 2026-12-21).
  46 kriteria ber-ID: R-EL-01..15 (elicitation gate), R-GR-01..06 (grounding),
  R-EX (infra eksekusi), R-VE (verifikasi), R-ME (memory), R-NF (non-fungsional),
  R-HM-01..12 (**L5 Harness Meta-Awareness** — harness dipahami model).
  Termasuk metrik evaluasi M1–M15, risiko, mapping ke pi, roadmap Fase 0–3,
  5 keputusan terbuka (§10).
- `NOTES.md` — backbone riset: semua temuan terdistilasi dengan angka & sumber
  (Synopticon harness effect, ICLR 2025 Active Task Disambiguation/EIG,
  ACL 2026 SAGE-Agent/EVPI, EMNLP 2025 AwN/NoisyToolBench, SDEpedia reverse
  prompting, oh-no-harness interview skill, definisi konstitutif arXiv
  2606.10106, studi 11 harness arXiv 2609.00006, dll). §8 = riset
  **self-comprehensibility** (Hermes #24154, arXiv 2612.09551/2606.22528/
  2605.26731/2510.22977, Anthropic tool-writing, ADK-Rust, Harn); §8.10–8.11 =
  distilasi **deep-dive putaran 3** (4 sudut paralel).
- `research/deepdive/angle-{a,b,c,d}-*.md` — temuan mentah deep-dive putaran 3:
  A = bukti empiris kegagalan memahami runtime; B = batas ilmiah introspeksi;
  C = pola engineering harness produksi; D = teori, evaluasi & masalah terbuka
  (semua sumber terverifikasi, tabel referensi lengkap di masing-masing file).
- `prototype/fase-0/` — artefak Fase 0 (tanpa kode): AGENTS-RATCHET.md,
  TEMPLATE-ELICITATION.md, TEMPLATE-KONTRAK-SPEC.md, validation-dry-run.md
  (dry run cleanup-deps; M1–M3 informal ✓).
- `.agents/skills/interview/` — **artefak Fase 1**: skill pi `interview`
  (SKILL.md = gerbang elicitation L0 + references/kontrak-spec.md).
  Project-local, ter-discover via `.agents/skills/` di repo root.
  **Format pertanyaan (2026-12-21):** tiap ronde = satu pertanyaan fokus +
  opsi ter-enumerasi (A/B/C) + rekomendasi & alasan + escape hatch "atau jawab
  sendiri" (default semua pertanyaan, bukan hanya fatigue).
- `specs/csv-data-export.md` — **artefak validasi**: kontrak spec approved
  (tugas greenfield "download data sendiri dalam CSV"; 5 ronde Standard; Fase A✓).
- `specs/self-evolving-harness.md` — **kontrak L6 approved 2026-12-24** (9 ronde
  interview Deep; log keputusan lengkap; AC-1..AC-6; 4 asumsi inferred
  disetujui sebagai default: caps, idle 15 menit / 20 turn / fallback 6 jam,
  M=10 / N=20, holdout di luar workspace).
- `SPEC.md`, `PLAN.md`, `AGENTS.md` — **artefak L6 dalam English**: spec L6
  (arsitektur, L1/L2/L3, R-EV-01..11, risiko, metrik EV-M1..M6), rencana
  EV-1..EV-4 dengan verifikasi per tahap, aturan proyek <60 baris (ratchet).
- `.pi/extensions/signal-recorder/` — **kode L6 EV-1**: recorder in-band
  (tool_error, user_correction, gate_violation, failed_check, rework, checkpoint).
- `evolution/ledger/` — **kode L6 EV-1**: skema ledger (`SCHEMA.md`) & log sinyal (`signals.jsonl`).
- `evolution/bench/`, `evolution/builder/`, `evolution/constitution/`, `evolution/reports/` — **kode L6 EV-2**:
  benchmark runner headless (`run-bench.ts`), evaluasi 3 lapis (`suite/`, `replay/`, `holdout/`),
  konstitusi L1 (`caps.yaml`, `anchors.yaml`), pengujian add-only (`add-only.test.ts`),
  dan baseline performa (`baseline.json`).
- `prototype/fase-1/README.md` — Fase 1: cara aktivasi + uji nyata skill.
- `HANDOFF.md` — file ini.

**Status riset:** SELESAI (tiga putaran: elicitation/grounding → self-comprehensibility
atas insight user m00014 → deep-dive self-comprehensibility 4 sudut paralel:
bukti kegagalan runtime, batas introspeksi, pola engineering produksi, teori &
evaluasi). Spec v1.2 ditulis sebagai draf untuk review user.

**Keputusan §10 — SEMUA SUDAH DIPUTUSKAN user (2026-12-21, satu per satu):**
1. Path build: **(a) prototype Fase 0–2 di pi** — bertahap: Fase 0 (tanpa kode)
   → validasi hasil kerja nyata → Fase 1 (skill `interview`) → Fase 2 (extension
   gate + generator blok + hook re-inject).
2. Depth default interview: **(c) adaptif dengan routing** — scan ledger dulu;
   konkret & low-ambiguity → Quick (1–2 ronde); ≥2 dimensi berisiko tinggi atau
   operasi destruktif/production/data → Standard/Deep; ragu → Standard;
   pilihan eksplisit user selalu menang (R-EL-15).
3. Cakupan L0: **(c) coding-first + fallback generik** — template `coding` penuh
   + fallback minimal (scope, definition-of-done, constraint); ledger &
   Direction Contract data-driven → template jenis baru = lapisan aditif.
4. Preference profiles: **(a) cold start** — organik dari jawaban interview,
   versioned, di-approve user; impor eksplisit opsional kelak, bukan default.
5. Profil comprehensibility: **(c) hybrid type-aware** — blok `<harness>` kecil
   enumeratif (fakta + gate + safety coverage; ≤6 KiB; byte-stabil;
   harness-internal only) + introspeksi on-demand (`/harness-info`); diprofil
   per keluarga model via A/B M14.

**Konteks teknis penting:**
- Host prototype direncanakan: **pi** (MIT, v1.10.0) di
  `/data/data/com.termux/files/home/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/pi-coding-agent`
  — docs di `.../docs/`, contoh extension di `.../examples/extensions/`
  (pola relevant: `confirm-destructive.ts`, `dirty-repo-guard.ts`,
  `custom-compaction.ts`, `handoff.ts`).
- Rencan prototype: skill `interview` (adaptasi pola oh-no-harness: Ambiguity
  Ledger 7 dimensi, routing source-of-truth, Direction Contract, closure gate,
  approval 2 fase) + extension enforcement gate (blokir tool eksekusi sampai
  spec approved; persist via `pi.appendEntry`).
- Bahasa komunikasi user: Indonesia.
- Insight user yang menjadi dasar L5 (m00014): harness harus **dipahami
  sepenuhnya oleh model** — riset menunjukkan model tidak otomatis paham
  runtime-nya (identity confusion, recognition–execution gap, governance decay,
  harness-complexity paradox). Solusi spec: R-HM-01..12 (self-description
  ter-generate, identity anchor, introspeksi, tool description = kontrak,
  proximity+pinning+enforcement, verbosity tier-aware, progressive disclosure,
  kejujuran kapabilitas, trust boundary + source labeling, survival lintas
  kompaksi + disclosure lossless, clause precedence + negative facts,
  resolusi tool-call + validasi hasil). Bukti pendukung terkuat:
  self-report model ≈ acts generatif (Zenodo 10.5281/zenodo.22064442);
  introspeksi internal hanya ~20% andal (2601.01828); aturan visible dilanggar
  33–38% tapi satu kalimat precedence membalik 4,2%→91,4% (2610.30571);
  1/3 tool result dipotong diam-diam (2610.36114); justifikasi teoretis:
  agent general HARUS punya model prediktif lingkungannya (ICML 2025).

**Cara lanjut di sesi baru:** kelima keputusan §10 sudah dijawab (2026-12-21).
Progres: **Fase 0 ✓** (`prototype/fase-0/` + dry-run tervalidasi), **Fase 1 ✓
skill dibangun** (`.agents/skills/interview/`) **+ format pertanyaan baru ✓**
(opsi+rekomendasi+alasan; tervalidasi via run greenfield →
`specs/csv-data-export.md` approved; M1–M3 informal ✓). Next: **Fase 2** (extension gate R-EL-13) **atau** — lebih baru (2026-12-24) —
L6 self-evolving harness.
**EV-1, EV-2, EV-3 SELESAI**:
- EV-1 (recorder in-band + ledger) terverifikasi (11 tests pass, zero-behavior-change).
- EV-2 (benchmark runner + suite/replay/holdout + anchors + baseline 1.0 noise band 0.0 + add-only test pass).
- EV-3 (builder pipeline + clustering + L1 admission control + L1 evaluation gate + apply + auto-rollback + caps stop + 7 builder tests pass).
- EV-4 (coherence review + report generator + metrics wiring EV-M1..EV-M6 + DoD C/B validators + 13 builder tests pass; total 26 tests pass).
- Watcher daemon (`watch.ts` + `watch-core.ts`): auto-trigger out-of-band berbasis `fs.watch` + auto-spawn dari extension `signal-recorder` saat `session_start` (33 total tests pass).
**Gate status:** DoD A (real end-to-end cycle) belum teramati; DoD C (10 patch) & DoD B (20 siklus) masih `pending` —
butuh akumulasi siklus nyata; generator laporan: `node evolution/builder/report.ts` → `evolution/reports/evolution-report.md`.
Jangan riset ulang dari nol — `NOTES.md` (§8.10–8.11) dan
`research/deepdive/` sudah memuat semua temuan (delegasi riset web hanya jika
user minta tambahan).
