# Maximal-Elicitation Harness

Spesifikasi & riset untuk **harness "maksimal-elicitation"** — harness agent yang
mengeluarkan kapabilitas model secara maksimal, dengan tiga lapis:

1. **Gerbang Elicitation (L0)** — reverse prompting: model tidak boleh menebak
   asumsi; ambiguitas dieksplisitkan sebelum eksekusi.
2. **Gerbang Grounding (L1)** — klaim faktual harus berasal dari output tool,
   bukan dari memori parameter (anti-hallucination).
3. **Harness Meta-Awareness (L5)** — harness harus *dipahami sepenuhnya oleh
   model itu sendiri*: self-description ter-generate, introspeksi runtime,
   deskripsi tool sebagai kontrak, proximity + pinning untuk aturan.
4. **Harness Self-Evolution (L6)** — harness *berevolusi secara otonom dari
   lingkungannya, bukan dari bobot model*: merekam kegagalannya sendiri,
   mengusulkan patch lewat builder out-of-band, menerapkan hanya jika lolos
   gate (suite + replay + holdout, tanpa regresi), selalu bisa rollback, dengan
   konstitusi (L1) yang terkunci dari agent. Spec: `SPEC.md` (English).

## Isi repo

| File | Isi |
|---|---|
| `SPEC-HARNESS.md` | Spesifikasi kebutuhan v1.2 — 46 kriteria ber-ID (R-EL, R-GR, R-EX, R-VE, R-ME, R-HM-01..12, R-NF), metrik M1–M15, risiko, mapping ke pi, roadmap, keputusan terbuka (§10) |
| `NOTES.md` | Backbone riset — semua temuan terdistilasi dengan angka & sumber (Synopticon, SAGE-Agent, arXiv 2612.09551/2606.22528/2605.26731/2510.22977, Anthropic tool-writing, ADK-Rust, dll); §8.10–8.11 = distilasi deep-dive putaran 3 |
| `research/deepdive/` | Temuan mentah deep-dive self-comprehensibility (4 sudut paralel: bukti kegagalan runtime, batas introspeksi, pola engineering produksi, teori & evaluasi) — `angle-a-failure-evidence.md`, `angle-b-introspection-limits.md`, `angle-c-engineering-patterns.md`, `angle-d-theory-eval.md` |
| `prototype/fase-0/` | Artefak Fase 0: AGENTS ratchet, template elicitation, kontrak spec, dry-run validasi |
| `.pi/extensions/signal-recorder/` | **L6 EV-1**: extension recorder in-band — merekam sinyal kegagalan ke ledger tanpa mengubah perilaku sesi (zero-behavior-change terverifikasi) |
| `evolution/ledger/` | **L6 EV-1**: skema & berkas ledger sinyal kegagalan & checkpoint (`SCHEMA.md`, `signals.jsonl`) |
| `evolution/bench/` | **L6 EV-2**: dataset benchmark L2 (`suite/`, `replay/`, `holdout/`) & pengujian add-only invariant |
| `evolution/constitution/` | **L6 EV-2**: batas sumber daya (`caps.yaml`) & anchor acuan (`anchors.yaml`) |
| `evolution/builder/` | **L6 EV-2..EV-4**: benchmark runner (`run-bench.ts`), pipeline builder (`run-cycle.ts`, `cluster.ts`, `strategy/`, `enforce/`), watcher daemon (`watch.ts`, `watch-core.ts`), coherence review (`strategy/coherence.ts`), report generator (`report.ts`) |
| `evolution/reports/` | **L6 EV-2..EV-4**: baseline (`baseline.json`), audit admission (`audit.jsonl`), registry patch (`last-known-good.json`), metrik (`metrics.json`), laporan (`evolution-report.md`, `dod-c.json`, `dod-b.json`) |
| `.agents/skills/interview/` | **Fase 1**: skill pi `interview` (gerbang elicitation L0) — project-local, ter-discover; format pertanyaan default = opsi A/B/C + rekomendasi & alasan + escape hatch |
| `specs/csv-data-export.md` | Artefak validasi: kontrak spec **approved** dari run greenfield (validasi format pertanyaan baru) |
| `specs/self-evolving-harness.md` | **Kontrak L6 self-evolving harness — approved 2026-12-24** (9 ronde interview Deep; log keputusan; AC-1..AC-6; 4 asumsi inferred disetujui sebagai default) |
| `SPEC.md` | **Spesifikasi L6** (English): arsitektur, tiga lapis mutasi L1/L2/L3, siklus evolusi, R-EV-01..11, risiko, metrik EV-M1..M6 |
| `PLAN.md` | **Rencana implementasi L6** (English): tata letak file, tahap EV-1 recorder → EV-2 benchmark → EV-3 builder+gate+rollback → EV-4 DoD, trace requirement→tahap |
| `AGENTS.md` | Aturan proyek untuk agent (English, <60 baris, ratchet): perintah, peta arsitektur, 7 hard constraint + alasan, decision log |
| `HANDOFF.md` | Status proyek & cara lanjut di sesi baru |

## Status

Riset: **selesai** (tiga putaran, putaran terakhir = deep-dive self-comprehensibility
4 sudut paralel). Spec: **draf v1.2** — kelima keputusan §10 sudah diputuskan
(2026-12-21), path **(a) prototype Fase 0–2 di pi**. Progres: **Fase 0 ✓**
(`prototype/fase-0/` + dry-run tervalidasi), **Fase 1 ✓** — skill `interview`
dibangun (`.agents/skills/interview/`) **+ format pertanyaan baru ✓**
(opsi A/B/C + rekomendasi & alasan + escape hatch; tervalidasi via run
greenfield → `specs/csv-data-export.md` approved; M1–M3 informal ✓).
Next: **Fase 2** (extension enforcement gate R-EL-13). Opsional: validasi
pada tugas nyata (repo nyata).

**L6 Self-Evolving Harness (2026-12-24):** kontrak `specs/self-evolving-harness.md`
**approved**; `SPEC.md` + `PLAN.md` + `AGENTS.md` ditulis (English). **EV-1..EV-4 delivered**
(recorder in-band + benchmark runner & baseline + builder/attendance/gate/apply/rollback + coherence review + report & metrics).
**Gate status:** DoD A belum teramati pada siklus nyata; DoD C (`10 patch`) & DoD B (`20 siklus`) masih `pending` — butuh akumulasi siklus nyata.

Bahasa dokumen: SPEC/PLAN/AGENTS dalam **English**; dokumen riset & handoff
lama dalam Indonesia. Komunikasi dengan user: Indonesia.
