# HANDOFF — status proyek & cara lanjut

**Proyek:** Spesifikasi & prototype harness "maksimal-elicitation" (harness yang
mengeluarkan kapabilitas model agent secara maksimal, dengan gerbang reverse
prompting + grounding anti-hallucination).

**File di folder ini:**
- `SPEC-HARNESS.md` — dokumen spesifikasi kebutuhan (draf **v1.1**, 2026-12-21).
  42 kriteria ber-ID: R-EL-01..15 (elicitation gate), R-GR-01..06 (grounding),
  R-EX (infra eksekusi), R-VE (verifikasi), R-ME (memory), R-NF (non-fungsional),
  R-HM-01..08 (**L5 Harness Meta-Awareness** — harness dipahami model).
  Termasuk metrik evaluasi M1–M13, risiko, mapping ke pi, roadmap Fase 0–3,
  5 keputusan terbuka (§10).
- `NOTES.md` — backbone riset: semua temuan terdistilasi dengan angka & sumber
  (Synopticon harness effect, ICLR 2025 Active Task Disambiguation/EIG,
  ACL 2026 SAGE-Agent/EVPI, EMNLP 2025 AwN/NoisyToolBench, SDEpedia reverse
  prompting, oh-no-harness interview skill, definisi konstitutif arXiv
  2606.10106, studi 11 harness arXiv 2609.00006, dll). §8 = riset
  **self-comprehensibility** (Hermes #24154, arXiv 2612.09551/2606.22528/
  2605.26731/2510.22977, Anthropic tool-writing, ADK-Rust, Harn).
- `HANDOFF.md` — file ini.

**Status riset:** SELESAI (dua putaran: elicitation/grounding, lalu
self-comprehensibility atas insight user m00014). Spec v1.1 ditulis sebagai
draf untuk review user.

**Keputusan yang masih MENUNGGU user (SPEC-HARNESS.md §10):**
1. Path: (a) prototype Fase 0–2 di pi, (b) iterasi spec dulu, (c) cukup referensi.
2. Depth default interview: Standard (rekomendasi riset) vs Quick.
3. Cakupan L0: hanya coding task vs semua jenis tugas.
4. Preference profiles: dari nol vs impor kebiasaan existing.
5. **Profil comprehensibility (baru, v1.1):** seberapa banyak self-description
   yang diekspos per tipe model — minimalis ala pi vs blok `<harness>` eksplisit
   ala ADK-Rust (type-aware: chat sensitif verbosity, reasoning untung strict).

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
  harness-complexity paradox). Solusi spec: R-HM-01..08 (self-description
  ter-generate, identity anchor, introspeksi, tool description = kontrak,
  proximity+pinning+enforcement, verbosity tier-aware, progressive disclosure,
  kejujuran kapabilitas).

**Cara lanjut di sesi baru:** baca `SPEC-HARNESS.md` §10 + tanya user keputusan
 mana yang diambil, lalu eksekusi. Jangan riset ulang dari nol — `NOTES.md`
 sudah memuat semua temuan (delegasi riset web hanya jika user minta tambahan).
Jangan mulai prototype sebelum 5 keputusan §10 dijawab user.
