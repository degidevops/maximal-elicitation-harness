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

## Isi repo

| File | Isi |
|---|---|
| `SPEC-HARNESS.md` | Spesifikasi kebutuhan v1.2 — 46 kriteria ber-ID (R-EL, R-GR, R-EX, R-VE, R-ME, R-HM-01..12, R-NF), metrik M1–M15, risiko, mapping ke pi, roadmap, keputusan terbuka (§10) |
| `NOTES.md` | Backbone riset — semua temuan terdistilasi dengan angka & sumber (Synopticon, SAGE-Agent, arXiv 2612.09551/2606.22528/2605.26731/2510.22977, Anthropic tool-writing, ADK-Rust, dll); §8.10–8.11 = distilasi deep-dive putaran 3 |
| `research/deepdive/` | Temuan mentah deep-dive self-comprehensibility (4 sudut paralel: bukti kegagalan runtime, batas introspeksi, pola engineering produksi, teori & evaluasi) — `angle-a-failure-evidence.md`, `angle-b-introspection-limits.md`, `angle-c-engineering-patterns.md`, `angle-d-theory-eval.md` |
| `prototype/fase-0/` | Artefak Fase 0: AGENTS ratchet, template elicitation, kontrak spec, dry-run validasi |
| `.agents/skills/interview/` | **Fase 1**: skill pi `interview` (gerbang elicitation L0) — project-local, ter-discover; format pertanyaan default = opsi A/B/C + rekomendasi & alasan + escape hatch |
| `specs/csv-data-export.md` | Artefak validasi: kontrak spec **approved** dari run greenfield (validasi format pertanyaan baru) |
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

Bahasa dokumen: Indonesia.
