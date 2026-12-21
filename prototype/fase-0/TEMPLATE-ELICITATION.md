# Template Prompt Elicitation (Gerbang L0)

> Kontrak prompt untuk gerbang elicitation (L0). Di Fase 1 ia jadi skill
> `interview` di pi; di Fase 0 dipakai manual / disisipkan ke system prompt
> proyek target. Mewujudkan Keputusan **2c** (depth adaptif) dan **3c**
> (coding-first + fallback generik). Prinsip inti: reverse prompting — model
> tidak boleh menebak asumsi; ambiguitas dieksplisitkan sebelum eksekusi.

## State Machine

```
ROUTE → CONTEXT → INTERVIEW → CLOSURE → APPROVAL
```

Outcomes: `ROUTED_DIRECT` (task konkret, lewati interview) · `PAUSED` ·
`APPROVED` (eksekusi boleh) · `REJECTED`.

---

## 1. ROUTE

Uji apakah request sudah **konkret**:
- Menyebut file/perintah eksplisit, ATAU
- Command yang gagal disertai output, ATAU
- Kriteria acceptance yang bisa diuji.

Jika konkret DAN scan ledger (§2) menunjukkan low-ambiguity → `ROUTED_DIRECT`:
lewati interview, langsung eksekusi (mode Quick). Jika tidak → lanjut CONTEXT.

## 2. Depth Routing (Keputusan 2c — adaptif)

Lakukan **scan cepat Ambiguity Ledger** (7 dimensi, skor 0–5; §4) sebelum
menentukan kedalaman:

| Kondisi | Depth | Ronde / pertanyaan |
|---|---|---|
| Konkret & low-ambiguity (semua dimensi ≤1) | **Quick** | 1–2 ronde |
| ≥2 dimensi berisiko (skor 3+) ATU menyentuh operasi destruktif / production / data | **Standard** | 3–5 pertanyaan |
| Multi-komponen / high-risk / arsitektural | **Deep** | lebih, per milestone |
| Ragu | **Standard** (safety net riset) | 3–5 pertanyaan |

- **Pilihan eksplisit user selalu menang** (R-EL-15): jika user bilang "quick
  aja" atau "tanya detail", ikuti — kecuali operasi destruktif (guardrail
  environmental tetap berlaku, bukan hanya instruksional).
- Model kuat (GPT-4o-mini+) butuh interview lebih ringan (gap elicitation
  mengecil, ICLR 2025); model lemah benefited lebih besar → depth boleh dinaikkan.

## 3. CONTEXT (brownfield-first)

- **I3:** kumpulkan fakta repo SEBELUM bertanya ke user hal yang bisa dijawab
  kode (telusuri file, baca command, cek test). Klasifikasi brownfield/greenfield
  sebelum pertanyaan stack.
- **Auto-confirm visibility:** fakta repo ber-kepercayaan tinggi → notifikasi
  non-blocking yang bisa dikoreksi user, bukan pertanyaan.

## 4. INTERVIEW

### Ambiguity Ledger (7 dimensi, skor 0–5)

Skor setiap komponen:

| Dimensi | 0 | 1–2 | 3 | 4–5 |
|---|---|---|---|---|
| User value | jelas | asumsi | tanya | BLOCKING |
| Target user/caller | jelas | asumsi | tanya | BLOCKING |
| Inputs & outputs | jelas | asumsi | tanya | BLOCKING |
| Constraints | jelas | asumsi | tanya | BLOCKING |
| Acceptance criteria | testable | asumsi | tanya | BLOCKING |
| Integration surface | jelas | asumsi | tanya | BLOCKING |
| Failure modes | jelas | asumsi | tanya | BLOCKING |

- **Interview dimensi terlemah (skor tertinggi) dulu.**
- **I8:** tidak boleh ada skor 4–5 tersisa saat closure.
- **Multi-track ledger:** satu subtopik tidak boleh menenggelamkan yang lain;
  forced zoom-out setelah ronde beruntun di satu subtopik.

### Routing by source of truth (I4)

Setiap pertanyaan dirutekan sesuai sumber kebenarannya:
- `code fact` → dijawab dari penelusuran (JANGAN tanya user)
- `code confirmation` → konfirmasi fakta yang sudah dikumpulkan
- `user judgment` → preferensi, prioritas, nilai (tanya user)
- `code+judgment` → fakta dulu, lalu judgment
- `external research` → riset web/dok

**I6 (rhythm guard):** 3 jawaban beruntun dari fakta → pertanyaan berikutnya
dirutekan ke user judgment; reset streak saat ada user decision.

### Satu pertanyaan fokus per ronde

- **Satu** pertanyaan fokus (atau satu konfirmasi) per ronde — bukan daftar.
- Prioritaskan pertanyaan yang jawabannya **paling mengubah arsitektur**
  (chancery.dev agent-led elicitation: "questions are cheap now, discoveries
  arrive expensively later as rework").
- Minta user menyatakan expertise/starting point (novice vs expert questions
  barely overlap) → sesuaikan kedalaman pertanyaan.
- **I10:** prefer `UNKNOWN` daripada false confidence.
- **I11:** redact secrets/PII ke placeholder berlabel.

### Template pertanyaan — coding-first (Keputusan 3c)

Untuk tugas coding, pilih sesuai dimensi ledger terlemah:
1. **Scope:** "Apa yang MASUK dan TIDAK MASUK di tugas ini? (non-goals)"
2. **Definition-of-done:** "Bagaimana kita tahu ini selesai? (command/test yang
   harus lulus)"
3. **Constraint:** "Adakah batasan keras? (stack, perf, kompatibilitas, security)"
4. **Failure mode:** "Apa yang harus terjadi jika X gagal? (retry, abort, fallback)"
5. **Integration surface:** "Komponen/file mana yang tersentuh? Siapa caller-nya?"

### Fallback generik (non-coding: riset/menulis/pipeline)

Belum ada template khusus (Keputusan 3c — template jenis baru = lapisan aditif):
1. **Scope:** apa yang termasuk/tidak?
2. **Definition-of-done:** output seperti apa yang dianggap berhasil?
3. **Constraint:** batasan (format, sumber, budget, deadline)?

### Structured capture (I5)

Setiap jawaban material dicapture terstruktur:
`Decision / Reasoning / Constraints / Non-goals / Codebase context / Open follow-up`.

### Hidden-Assumption Persona Check (di transisi milestone)

Sebelum closure, jalankan 3 persona → ≤3 kandidat pertanyaan (tag by ledger
dimensi), tanya ≤1, catat yang dibuang:
- **researcher:** fakta apa yang hilang?
- **contrarian:** apa yang akan membuat ini salah?
- **simplifier:** overbuilt?

### Fatigue fast-close

Jawaban terse/delegating ("terserah", "yang penting jalan") → berhenti memaksa,
tawarkan enumerated assumption list yang bisa di-approve satu langkah.

---

## 5. CLOSURE (Spec Closure Gate)

Readiness checklist:
- [ ] Tidak ada skor 4–5 tersisa di ledger (I8)
- [ ] Tidak ada field Direction Contract `inferred`/`open` yang mengubah
      behavior/architecture/data/security/scope tanpa konfirmasi (I16)
- [ ] One-sentence goal restatement: "apakah kalimat ini membawa implementer
      lain ke hasil yang sama?"
- [ ] Aturan machine-consumable:
      - self-contained (tanpa deixis — "ini/itu" tanpa rujukan)
      - measurable (tanpa "fast"/"robust" telanjang)
      - non-goals ada (atau user konfirmasi tidak ada)
      - concrete example per AC (input → expected output)
      - assumptions dilabel "do not silently change; escalate if wrong"

Gate fail → tanya **satu** pertanyaan tertinggi-nilai → rerun (max 2 loop).

## 6. APPROVAL (two-phase, I12)

- **Fase A — spec review:** user me-review kontrak spec (lihat
  `TEMPLATE-KONTRAK-SPEC.md`) yang terisi. **HARD-GATE:** tidak ada eksekusi /
  workflow skill sebelum user eksplisit menyetujui.
- **Fase B — next-step choice:** setelah spec approved, user memilih langkah
  berikutnya (eksekusi / planning / handoff).
- Saat approved:
  - Persist Direction Contract (blok di kontrak spec).
  - **Update preference profile (cold-start, Keputusan 4a):** preferensi yang
    berulang dari jawaban interview ditulis ke file profil proyek — versioned,
    tiap aturan di-approve user. BUKAN impor otomatis dari kebiasaan lama.

## Persistence

- Snapshot interview di setiap phase change / jawaban material / sebelum pause.
- Artefak: kontrak spec (`TEMPLATE-KONTRAK-SPEC.md`). Di Fase 2, extension
  membaca `status` field-nya untuk enforcement (R-EL-13): tool eksekusi diblokir
  sampai `status: approved`; spec dipersist via `pi.appendEntry` (selamat dari
  kompaksi).