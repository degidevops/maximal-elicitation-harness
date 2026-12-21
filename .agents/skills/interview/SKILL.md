---
name: interview
description: >-
  Gerbang elicitation (reverse prompting) untuk tugas coding. Sebelum mengeksekusi
  tugas coding yang tidak trivial/ambigu, jalankan interview terstruktur —
  Ambiguity Ledger, depth routing (Quick/Standard/Deep), Spec Closure Gate — lalu
  hasilkan kontrak spec yang di-approve user SEBELUM kode ditulis atau operasi
  destruktif dilakukan. Pakai saat: tugas coding punya asumsi tersembunyi,
  scope/acceptance criteria kabur, menyentuh operasi destruktif/production/data,
  atau user ingin requirements dikunci dulu. Lewati (route direct) untuk tugas
  konkret & trivial.
---

# Interview — Gerbang Elicitation (L0)

**Prinsip inti: reverse prompting.** Jangan menebak asumsi. Eksplisitkan
ambiguitas sebelum eksekusi. **Jangan pernah menulis kode / menjalankan operasi
destruktif sebelum kontrak spec ber-`status: approved`.**

Skill ini memwujudkan Keputusan §10 SPEC-HARNESS: **2c** (depth adaptif),
**3c** (coding-first + fallback generik), **4a** (cold-start preference profile),
**5c** (comprehensibility hybrid — lihat catatan di bawah).

## State machine

```
ROUTE → CONTEXT → INTERVIEW → CLOSURE → APPROVAL
```

Outcomes: `ROUTED_DIRECT` (task konkret → lewati interview) · `PAUSED` ·
`APPROVED` (eksekusi boleh) · `REJECTED`.

## Langkah 1 — ROUTE

Request **konkret** bila: menyebut file/perintah eksplisit, ATAU command gagal +
output, ATAU punya acceptance criteria yang bisa diuji.

Konkret DAN scan ledger (Langkah 2) low-ambiguity (semua dimensi ≤1) →
**`ROUTED_DIRECT`**: lewati interview, langsung eksekusi (mode Quick).
Selain itu → lanjut Langkah 2.

## Langkah 2 — Depth routing (scan ledger DULUAN)

Ambiguity Ledger — skor tiap dimensi 0–5:

| Dimensi | 0–1 | 2 | 3 | 4–5 |
|---|---|---|---|---|
| User value | jelas | asumsi | tanya | BLOCKING |
| Target user/caller | jelas | asumsi | tanya | BLOCKING |
| Inputs & outputs | jelas | asumsi | tanya | BLOCKING |
| Constraints | jelas | asumsi | tanya | BLOCKING |
| Acceptance criteria | testable | asumsi | tanya | BLOCKING |
| Integration surface | jelas | asumsi | tanya | BLOCKING |
| Failure modes | jelas | asumsi | tanya | BLOCKING |

Depth:

| Kondisi | Depth | Ronde / pertanyaan |
|---|---|---|
| Konkret & low-ambiguity (semua ≤1) | **Quick** | 1–2 |
| ≥2 dimensi skor 3+ ATU operasi destruktif/production/data | **Standard** | 3–5 |
| Multi-komponen / high-risk / arsitektural | **Deep** | lebih, per milestone |
| Ragu | **Standard** (safety net) | 3–5 |

- Operasi destruktif/production/data: **guardrail environmental berlaku** (bukan
  hanya instruksional) — pilihan user pun tidak menimpa guardrail ini.
- **Pilihan eksplisit user selalu menang (R-EL-15)** ("quick aja" / "tanya
  detail"), kecuali guardrail destruktif di atas.
- Model kuat butuh interview lebih ringan; model lemah benefited lebih besar →
  depth boleh dinaikkan.

## Langkah 3 — CONTEXT (brownfield-first, I3)

Kumpulkan fakta repo **SEBELUM** bertanya ke user hal yang bisa dijawab kode:
telusuri file, baca command, cek test/build. Klasifikasi brownfield/greenfield
dulu sebelum pertanyaan stack. Fakta ber-kepercayaan tinggi → notifikasi
non-blocking (bisa dikoreksi user), bukan pertanyaan.

## Langkah 4 — INTERVIEW

**Format pertanyaan — DEFAULT tiap ronde.** Setiap pertanyaan disajikan dengan:
1. **Opsi jawaban ter-enumerasi** (A/B/C, saling eksklusif, mencakup ruang
   jawaban yang wajar) — user bisa pilih cepat tanpa harus menyusun dari nol.
2. **Rekomendasi + alasannya** — agent mengambil sikap (berdasarkan best
   practice / risiko / konteks repo) supaya user paham *kenapa*, bukan cuma
   disodori pilihan kosong.
3. **Escape hatch:** "atau jawab sendiri kalau memang sudah punya gambaran."

Tetap **SATU pertanyaan per ronde** (atau satu konfirmasi) — opsi di atas adalah
bagian dari SATU pertanyaan itu, bukan daftar pertanyaan berbeda. Prioritaskan
yang jawabannya **paling mengubah arsitektur**.

Contoh format:
> **Ronde N — Batas privasi: data apa yang hitung "data mereka"?**
> - **A)** Hanya data milik user itu sendiri (profil, postingan, upload).
> - **B)** Data milik + record yang dia jadi pihak di dalamnya.
> - **C)** Semua yang tertaut akun (maksimal, termasuk soft-delete).
> 💡 **Rekomendasi: A** — risiko privasi paling kecil & sesuai regulasi "download
> your data"; C paling rawan bocor. ✏️ **Atau** jawab sendiri.

- **Dimensi terlemah (skor tertinggi) dulu.**
- Routing by source of truth (**I4**): `code fact` (jawab dari penelusuran,
  JANGAN tanya user) / `code confirmation` / `user judgment` / `code+judgment` /
  `external research`.
- **I6 rhythm guard:** 3 jawaban fakta beruntun → pertanyaan berikutnya dirutekan
  ke user judgment; reset streak saat ada user decision.
- **I10:** prefer `UNKNOWN` daripada false confidence. **I11:** redact
  secrets/PII → placeholder berlabel.
- **I8:** saat closure tidak boleh ada skor 4–5 tersisa.
- Minta user menyatakan expertise/starting point (novice vs expert) → sesuaikan
  kedalaman pertanyaan.
- Multi-track ledger: satu subtopik tidak boleh menenggelamkan yang lain; forced
  zoom-out setelah ronde beruntun di satu subtopik.

Template pertanyaan (coding-first, pilih sesuai dimensi terlemah). Tiap topik
disajikan pakai format opsi+rekomendasi di atas — opsi dibuat spesifik ke tugas:
1. **Scope** — "Apa yang MASUK dan TIDAK MASUK di tugas ini? (non-goals)"
2. **Definition-of-done** — "Bagaimana kita tahu ini selesai? (command/test yang harus lulus)"
3. **Constraint** — "Adakah batasan keras? (stack, perf, kompatibilitas, security)"
4. **Failure mode** — "Apa yang harus terjadi jika X gagal? (retry, abort, fallback)"
5. **Integration surface** — "Komponen/file mana yang tersentuh? Siapa caller-nya?"

Fallback generik (non-coding: riset/menulis/pipeline): Scope / Definition-of-done
/ Constraint.

**Persona check** (di transisi milestone, sebelum closure): 3 persona → ≤3
kandidat pertanyaan (tag by ledger dimensi), tanya ≤1, catat yang dibuang:
- **researcher:** fakta apa yang hilang? · **contrarian:** apa yang akan membuat
  ini salah? · **simplifier:** overbuilt?

**Fatigue fast-close:** kalau user terus delegating ("terserah", "yang penting
jalan") *meski sudah diberi opsi* → berhenti bertanya satu-satu; tawarkan
**assumption list sekaligus** yang bisa di-approve satu langkah (default per-
pertanyaan → mode bulk).

**Structured capture (I5)** tiap jawaban material:
`Decision / Reasoning / Constraints / Non-goals / Codebase context / Open follow-up`.

## Langkah 5 — CLOSURE (Spec Closure Gate)

Readiness checklist:
- [ ] Tidak ada skor 4–5 tersisa di ledger (I8)
- [ ] Tidak ada field Direction Contract `inferred`/`open` yang mengubah
      behavior/architecture/data/security/scope tanpa konfirmasi (I16)
- [ ] One-sentence goal restatement: "apakah kalimat ini membawa implementer
      lain ke hasil yang sama?"
- [ ] Aturan machine-consumable: self-contained (tanpa deixis) · measurable
      (tanpa "fast"/"robust" telanjang) · non-goals ada · concrete example per AC
      · assumptions dilabel "do not silently change; escalate if wrong"

Gate fail → tanya **SATU** pertanyaan tertinggi-nilai → rerun (max 2 loop).

## Langkah 6 — APPROVAL (two-phase, I12)

1. Isi kontrak spec (format: `references/kontrak-spec.md`) dari hasil interview.
   Simpan ke `specs/<slug>.md` (ikuti konvensi proyek; buat folder bila perlu).
2. **Fase A — spec review:** presentasikan kontrak yang terisi ke user.
   **HARD-GATE: tidak ada eksekusi / penulisan kode sebelum user eksplisit
   menyetujui.**
3. **Fase B — next-step choice:** setelah spec approved, user memilih langkah
   berikutnya (eksekusi / planning / handoff).
4. Saat approved: persist Direction Contract; **tawarkan update preference
   profile (cold-start, Keputusan 4a):** preferensi berulang dari jawaban
   interview ditulis ke file profil proyek — versioned, tiap aturan di-approve
   user. BUKAN impor otomatis dari kebiasaan lama.

## Invariants (referensi cepat)

**I3** brownfield-first · **I4** routing source-of-truth · **I5** structured
capture · **I6** rhythm guard · **I8** no 4–5 at closure · **I10** prefer UNKNOWN
· **I11** redact secrets · **I12** two-phase approval HARD-GATE · **I16**
inferred/open material memblokir approval · **R-EL-15** user choice menang
(kecuali guardrail destruktif).

## Catatan comprehensibility (Keputusan 5c)

Blok `<harness>` KECIL ENUMERATIF (fakta + gate + safety coverage, ≤6 KiB,
byte-stabil) disisipkan ke system prompt proyek target secara terpisah dari
skill ini — skill ini adalah gerbang elicitation-nya, bukan pembawa blok itu.
Generator blok + hook re-inject pasca-kompaksi adalah pekerjaan Fase 2.