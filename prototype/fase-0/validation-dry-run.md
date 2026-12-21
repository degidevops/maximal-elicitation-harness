# Validasi Fase 0 — Dry Run (CONTOH, bukan spec nyata)

> Contoh hasil menjalankan `TEMPLATE-ELICITATION.md` + `TEMPLATE-KONTRAK-SPEC.md`
> pada satu tugas coding konkret. Jawaban user **disimulasikan** untuk dry run;
> validasi nyata butuh task + user sungguhan. Tujuan: membuktikan template
> menghasilkan routing yang benar, menangkap ambiguitas blocking, dan producing
> kontrak yang terisi sebelum eksekusi.

## Tugas yang dipakai

> "Bersihkan dependency yang tidak terpakai di project Node.js."

Kenapa tugas ini bagus untuk validasi: bersifat **destruktif** (menghapus
dependency bisa merusak build) → menguji aturan eskalasi Keputusan 2c, dan punya
ambiguitas nyata di beberapa dimensi ledger → menguji closure gate.

---

## Walkthrough gerbang (state machine)

### 1. ROUTE
Request tidak konkret: tidak ada file/command eksplisit, tidak ada acceptance
criteria testable. → **tidak** `ROUTED_DIRECT`. Lanjut scan ledger.

### 2. Depth routing (Keputusan 2c)
Ambiguity Ledger (scan cepat, skor 0–5):

| Dimensi | Skor | Alasan |
|---|---|---|
| User value | 1 | "rampingkan project" — jelas arahnya |
| Target user/caller | 1 | developer/CI — cukup jelas |
| Inputs & outputs | 3 | package.json+lockfile; tapi dev/prod? workspaces? |
| Constraints | 3 | monorepo? format lockfile? boleh break build? |
| Acceptance criteria | 3 | "bersih" belum terukur |
| Integration surface | 3 | CLI sekali-jalan vs check CI? |
| **Failure modes** | **5** | **BLOCKING — deteksi "unused" false-positive → build rusak; destruktif** |

≥2 dimensi ≥3 **dan** failure mode destruktif (4–5) → eskalasi **Quick → Standard**.
(Pilihan eksplisit user bisa menimpa, tapi guardrail destruktif tetap berlaku.)

### 3. CONTEXT (brownfield-first)
Fakta repo dikumpulkan dulu sebelum tanya user: cek `package.json`, ada
`workspaces`? ada `npm test`/`build`? → asumsi brownfield single-package
(dikonfirmasi ke user di ronde 3).

### 4. INTERVIEW (Standard — 3–5 pertanyaan, satu per ronde, terlemah dulu)

**Ronde 1 — failure modes (BLOCKING, routing: user judgment):**
> "Dependency bisa ter-flag 'unused' padahal dipakai via dynamic import atau
> side-effect. Kalau terhapus, build rusak. Bagaimana script harus menangani
> risiko ini — preview+dry-run dulu, atau auto-revert kalau test gagal?"
>
> *Jawaban (simulasi):* "Dry-run dulu, baru eksekusi kalau saya confirm."

**Ronde 2 — acceptance criteria (routing: user judgment):**
> "Bagaimana kita verifikasi cleanup tidak merusak apa pun? `npm test` saja,
> atau `npm run build` juga, atau keduanya?"
>
> *Jawaban (simulasi):* "Keduanya harus lulus."

**Ronde 3 — constraints/scope (routing: code confirmation + user judgment):**
> "Ini single package atau monorepo/workspaces? Dev dependencies ikut dibersihkan
> atau hanya production?"
>
> *Jawaban (simulasi):* "Single package. Production dan dev sama-sama."

(Rhythm guard I6: 3 jawaban beruntun sudah menyentuh user judgment → cukup,
tidak ada dimensi 4–5 tersisa → lanjut CLOSURE.)

### 5. CLOSURE (Spec Closure Gate)
- Tidak ada skor 4–5 tersisa (failure mode turun ke 1 setelah dry-run disepakati). ✓
- Tidak ada field `inferred`/`open` material tanpa konfirmasi — 1 asumsi masih
  `open` (idempotensi) → **memblok approval** sampai dikonfirmasi (I16).
- One-sentence restatement + machine-consumable rules → lihat kontrak di bawah.

### 6. APPROVAL (two-phase, I12)
- Fase A: user review kontrak → approve (disimulasikan).
- Fase B: user pilih langkah berikutnya (eksekusi).
- Hard gate: tidak ada penghapusan dependency sebelum `status: approved`.

---

## Kontrak spec yang dihasilkan (terisi)

### Metadata
- **slug:** `cleanup-unused-deps`
- **status:** `approved` *(disimulasikan; nyata butuh approval user)*
- **tanggal:** `2026-12-21`
- **depth mode:** `Standard` (eskalasi dari Quick — failure mode destruktif)
- **model family:** `<contoh: claude-opus>` (utk profil comprehensibility, 5c)
- **requirements source:** user statement "Bersihkan dependency yang tidak terpakai" (verbatim short)

### Direction Contract
| Field | Isi | Confirmation status |
|---|---|---|
| User-confirmed primary goal | Kurangi dependency tak terpakai untuk merampingkan project & permukaan keamanan | `confirmed` |
| Required outcomes + AC IDs | AC-1..AC-5 | `confirmed` |
| Non-goals | Tidak upgrade versi dependency; tidak menyentuh transitive deps di luar lockfile | `confirmed` |
| Constraints | Single package (bukan monorepo); production + dev deps dalam scope; format lockfile dipertahankan | `inferred` → perlu konfirmasi |
| Do-not-silently-change assumptions | Deteksi "unused" tidak boleh menghapus dynamic/side-effect imports | `open` → memblokir approval |
| Direction-change approval rule | Setiap perubahan direction butuh approval eksplisit user | `confirmed` |

### Acceptance Criteria
- **AC-1** — Script lists unused deps + evidence.
  - Who validates: user · Success: laporan per-dep · Failure: tanpa alasan
  - Insufficient evidence: "X unused" tanpa bukti · Boundary: "unused" ≠ tak ada static import saja
  - Example: input package.json dgn `lodash` tak di-import → output "lodash: 0 static imports, not in side-effect list"
  - Status: `confirmed`
- **AC-2** — Dry-run/preview mode ada; tidak ada file diubah tanpa konfirmasi.
  - Who validates: user · Success: mode preview menampilkan diff sebelum tulis · Status: `confirmed`
- **AC-3** — Setelah removal, `npm test` DAN `npm run build` lulus.
  - Who validates: CI/sensor · Failure signal: test/build error · Status: `confirmed`
- **AC-4** — Menangani production & devDependencies terpisah.
  - Status: `inferred` (dari jawaban ronde 3)
- **AC-5** — Idempotent: jalan dua kali tidak menghapus ganda / error.
  - Status: `open` → **memblok approval** sampai dikonfirmasi

### Machine-Consumable Rules
- [x] self-contained (tanpa deixis)
- [x] measurable (AC-3 pakai command konkret)
- [x] non-goals ada
- [x] concrete example per AC
- [x] assumptions dilabel "do not silently change; escalate if wrong"

### One-Sentence Goal Restatement
> "Script CLI yang mengidentifikasi dan menghapus dependency Node.js tak
> terpakai pada single package dengan mode dry-run, tervalidasi `npm test` +
> `npm run build` lulus."

### Execution Sizing Hint
`STANDARD`

---

## Bukti M1–M3 (informal, dari dry run ini)

- **M1 (ambiguitas tertangkap sebelum rework):** ✓ — failure mode destruktif
  (skor 5) dan acceptance criteria kabur tertangkap SEBELUM eksekusi; tanpa
  gate, agent mungkin langsung hapus deps tanpa dry-run → build rusak.
- **M2 (jumlah pertanyaan proporsional):** ✓ — routing mengeskalasi Quick→Standard
  karena alasan terukur (≥2 dimensi ≥3 + destruktif), bukan asal tanya banyak;
  hanya 3 ronde, terlemah dulu.
- **M3 (kontrak lengkap):** ✓ — non-goals ada, AC testable dengan command konkret,
  assumptions labeled, dan 1 field `open`correctly memblokir approval (I16).

## Catatan / keterbatasan dry run
- Jawaban user disimulasikan → tidak menguji apakah template menangkap ambiguitas
  user NYATA. Validasi nyata: jalankan di tugas yang benar-benar dikerjakan.
- Enforcement struktural (R-EL-13) belum ada di Fase 0 — gate di sini berbasis
  prompt/kontrak. Hard-gate "approved" baru dipaksa extension di Fase 2.