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
| `SPEC-HARNESS.md` | Spesifikasi kebutuhan v1.1 — 42 kriteria ber-ID (R-EL, R-GR, R-EX, R-VE, R-ME, R-HM, R-NF), metrik M1–M13, risiko, mapping ke pi, roadmap, keputusan terbuka (§10) |
| `NOTES.md` | Backbone riset — semua temuan terdistilasi dengan angka & sumber (Synopticon, SAGE-Agent, arXiv 2612.09551/2606.22528/2605.26731/2510.22977, Anthropic tool-writing, ADK-Rust, dll) |
| `HANDOFF.md` | Status proyek & cara lanjut di sesi baru |

## Status

Riset: **selesai**. Spec: **draf v1.1 untuk review** — 5 keputusan masih menunggu
owner (lihat `SPEC-HARNESS.md` §10). Prototype belum dibangun.

Bahasa dokumen: Indonesia.
