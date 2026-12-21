# Fase 1 — Skill `interview` di pi

Mewujudkan Keputusan §10.1 (path build): setelah Fase 0 (artefak konfigurasi +
dry-run tervalidasi), Fase 1 memformalkan gerbang elicitation menjadi **skill pi**
yang ter-discover dan bisa dipakai pada tugas coding nyata.

## Artefak

Skill living di lokasi discover project-local pi (`.agents/skills/`):

```
.agents/skills/interview/
├── SKILL.md                    # gerbang elicitation (state machine + invariants)
└── references/
    └── kontrak-spec.md         # template artefak (Direction Contract + AC)
```

`SKILL.md` mengode TEMPLATE-ELICITATION.md + TEMPLATE-KONTRAK-SPEC.md Fase 0 ke
bentuk instruksi yang dijalankan agent, dengan frontmatter `name` + `description`
untuk routing pi. Memwujudkan Keputusan **2c** (depth adaptif), **3c**
(coding-first), **4a** (cold-start profile), **5c** (comprehensibility hybrid).

## Cara aktifkan

Pi memindai `.agents/skills/` **saat startup** (dari working directory lewat
ancestor, berhenti di repo root). Skill ini ada di repo root → ter-discover saat
pi dijalankan dari project ini.

- Setelah edit skill di sesi aktif: jalankan `/reload`.
- Paksa load (kalau model kelewat load): `/skill:interview <tugas>`.
- Cek: `/skill:interview` muncul di command discovery (tergantung setting
  `enableSkillCommands`).

## Cara uji (validasi nyata M1–M3)

1. `/reload` (atau restart pi) dari folder ini.
2. Beri satu **tugas coding nyata** yang ambigu/destruktif (atau task nyata dari
   project lain — lihat catatan global di bawah).
3. Amati: apakah ROUTE/depth mengambil keputusan benar? Apakah interview
   menangkap ambiguitas **sebelum** kode ditulis? Apakah closure gate menahan
   approval saat masih ada field `open`? Apakah kontrak spec terisi lengkap?

**M1** ambiguitas tertangkap sebelum rework · **M2** jumlah pertanyaan
proporsional (bukan asal banyak) · **M3** kontrak lengkap + approval hard-gate.

## Catatan cakupan (project-local vs global)

Skill ini **project-local** (hanya ter-discover di repo ini). Untuk menguji di
project coding lain, dua opsi:
- **Salin global:** copy `.agents/skills/interview/` → `~/.agents/skills/interview/`
  (tersedia di semua project). *Jangan lakukan tanpa konfirmasi user — ini
  mengubah environment global.*
- **Jalankan dari project yang punya skill:** taruh foldernya di `.agents/skills/`
  project target.

## Status

- [x] Skill dibangun (SKILL.md + references/kontrak-spec.md)
- [ ] Aktivasi (`/reload` / restart) + diverifikasi ter-discover
- [ ] Uji nyata pada tugas coding (validasi M1–M3)
- [ ] Iterasi template dari hasil nyata

## Lanjut ke Fase 2

Setelah validasi nyata: **Fase 2** = extension pi yang menegakkan R-EL-13
(memblok tool eksekusi sampai `status: approved`, baca field `status` kontrak
spec, persist via `pi.appendEntry`) + generator blok `<harness>` + hook
re-inject pasca-kompaksi (R-HM-10).