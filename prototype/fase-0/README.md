# Fase 0 — Konfigurasi (tanpa kode)

Artefak Fase 0 dari roadmap `SPEC-HARNESS.md`. Tidak butuh kode — murni
template/konfigurasi untuk menguji ide L0 (elicitation gate) di kerjaan nyata
sebelum investasi extension (Fase 2).

## Artefak

| File | Isi | Decision / kriteria yang diwujudkan |
|---|---|---|
| `AGENTS-RATCHET.md` | Template AGENTS.md <60 baris + aturan ratchet | R-ME-01; sensus 2610.31715 (74% directive tanpa alasan) |
| `TEMPLATE-ELICITATION.md` | Template prompt gerbang L0: state machine, Ambiguity Ledger, depth routing, closure gate, two-phase approval | Keputusan **2c** (depth adaptif), **3c** (coding-first + fallback generik) |
| `TEMPLATE-KONTRAK-SPEC.md` | Template artefak spec / Direction Contract yang diperiksa gate | R-EL closure gate; Keputusan **4a** (profil cold-start) |

## Cara pakai (validasi Fase 0)

1. Salin `TEMPLATE-ELICITATION.md` → sisipkan ke system prompt / skill proyek target.
2. Salin `AGENTS-RATCHET.md` → isi `AGENTS.md` proyek target, jaga <60 baris,
   hapus bagian meta setelah disalin.
3. Jalankan **tugas coding nyata** → lihat apakah interview menghasilkan
   `TEMPLATE-KONTRAK-SPEC.md` yang terisi dan di-approve **sebelum** eksekusi.
4. Ukur informal M1–M3 (kualitas elicitation):
   - M1: apakah ambiguitas tertangkap sebelum eksekusi (bukan setelah rework)?
   - M2: apakah jumlah pertanyaan proporsional dengan ambiguitas (routing jalan)?
   - M3: apakah kontrak lengkap (non-goals, AC testable, assumptions labeled)?

## Keputusan yang mengikat template ini

- **2c** depth adaptif: scan ledger dulu → konkret & low-ambiguity = Quick
  (1–2 ronde); ≥2 dimensi berisiko / operasi destruktif-production-data =
  Standard/Deep; ragu = Standard; pilihan eksplisit user selalu menang.
- **3c** coding-first + fallback generik: template pertanyaan coding penuh +
  fallback minimal (scope, definition-of-done, constraint) untuk non-coding.
- **4a** preference profiles cold-start: profil tumbuh dari jawaban interview,
  versioned, di-approve — bukan impor kebiasaan lama.
- **5c** comprehensibility hybrid: fakta harness (gate aktif, safety coverage)
  TIDAK hidup di AGENTS.md — itu ranah blok `<harness>` generated (Fase 2,
  R-HM-09). AGENTS.md = fakta proyek/codebase saja.

## Next

Validasi hasil kerja nyata → **Fase 1** (skill `interview` formal di pi) →
**Fase 2** (extension enforcement gate R-EL-13 + generator blok `<harness>` +
hook re-inject pasca-kompaksi R-HM-10).