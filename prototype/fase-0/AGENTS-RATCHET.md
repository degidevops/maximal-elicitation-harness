# AGENTS.md — Template Ratchet (<60 baris)

> Salin file ini ke `AGENTS.md` di root proyek target. Isi bagian bertanda
> `<...>`. Jaga total <60 baris setelah diisi. Hapus bagian "Aturan Ratchet"
> (meta) setelah disalin — itu instruksi pemelihara, bukan konten AGENTS.md.

## Aturan Ratchet (meta — JANGAN salin ke AGENTS.md target)

- **Budget baris:** <60 baris. Ratchet = budget hanya mengetat atau tetap.
  Menambah baris baru mengharuskan menghapus/menggabungkan yang lain, ATAU
  alasan eksplisit dicatat di decision log.
- **Setiap directive harus punya alasan.** Sensus 2610.31715: 74% directive di
  ekosistem nyata tanpa alasan → model tidak bisa mem-prioritaskan saat konflik.
  Format: `<aturan> — <alasan singkat>`.
- **Progressive disclosure:** AGENTS.md hanya memuat fakta yang harus selalu
  di-load; detail → pointer ke file (jangan inline).
- **Batas provenance (R-HM-09):** fakta harness (gate aktif, safety coverage,
  identitas runtime) TIDAK hidup di AGENTS.md — itu ranah blok `<harness>`
  generated harness-internal (Fase 2). AGENTS.md = fakta proyek/codebase saja,
  tidak pernah dicampur dengan self-description runtime.

---

## Template AGENTS.md target

```md
# <nama proyek>

<identitas: apa ini, 1 kalimat>

## Perintah
- build: `<command exact>`
- test: `<command exact>`
- lint: `<command exact>`
- <perintah lain yang sering dipakai>

## Peta arsitektur
- `<dir>/` — <tanggung jawab, 1 baris>
- `<dir>/` — <tanggung jawab, 1 baris>
- `<dir>/` — <tanggung jawab, 1 baris>

## Batasan keras
- <aturan> — <alasan>
- <aturan> — <alasan>
- <aturan> — <alasan>

## Pointer ke dokumen lebih dalam
- `<file>` — <isi>
- `<file>` — <isi>

## Decision log (ratchet)
- <tanggal>: <apa yang ditambah/dihapus + alasan>
```

> Catatan: bagian "Decision log (ratchet)" adalah mekanisme ratchet itu sendiri
> — setiap perubahan AGENTS.md dicatat di sini agar budget baris dan alasan
> tetap terlacak. Jika sudah mentok <60 baris, potong baris lain sebelum menambah.