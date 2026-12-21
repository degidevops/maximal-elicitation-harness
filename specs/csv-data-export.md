# Spec Contract — CSV Data Export

> Artefak interview skill (L0). Diisi saat CLOSURE, diperiksa gate APPROVAL.
> **Artefak validasi** (latihan greenfield — belum ada repo/fitur nyata).

## Metadata

- **slug:** `csv-data-export`
- **status:** `approved`  <!-- Fase A (spec review) ✓ user approve 2026-12-21; HARD-GATE lolos -->
- **tanggal:** `2026-12-21`
- **approved:** `2026-12-21` (Fase A ✓) · Fase B: menunggu pilihan user
- **depth mode:** `Standard`
- **model family:** `qwen` (profil comprehensibility, Keputusan 5c)
- **requirements source:** user statement — *"Tambahin fitur supaya user bisa download data mereka sendiri dalam bentuk CSV"*

## Direction Contract

| Field | Isi | Confirmation status |
|---|---|---|
| User-confirmed primary goal | User bisa meng-export **data miliknya sendiri** (profil + data yang dia buat) sebagai CSV via halaman download in-app, diproses job background. | `confirmed` |
| Required outcomes + AC IDs | AC-1 kelengkapan export · AC-2 integritas data · AC-3 keamanan akses · AC-4 job async berfungsi | `confirmed` |
| Non-goals | Data yang melibatkan user lain (pesan diterima, konten orang lain); export realtime/streaming; filter rentang tanggal/scope (MVP); export khusus mobile. | `confirmed` |
| Constraints | **Privasi:** hanya data milik user. **Mekanisme:** job async (non-blocking). **Delivery:** halaman in-app, auth sesi (tanpa link shareable). **Format:** satu CSV per tipe data → ZIP. | `confirmed` |
| Do-not-silently-change assumptions | (1) Kolom persis tiap CSV — schema standar, sesuaikan saat build. (2) Teknologi job queue/storage — pilihan standar. (3) Penanganan gagal job — retry + state error yang terlihat user. *Default standar; JANGAN ubah diam-diam — escalate kalau lain.* | `confirmed` (asumsi berlabel) |
| Direction-change approval rule | "Setiap perubahan direction butuh approval eksplisit user" | `confirmed` |

> **I16 check:** Tidak ada field `inferred`/`open` yang mengubah behavior/architecture/data/security/scope. Tiga assumsi di atas = detail implementasi (non-material) berlabel do-not-silently-change → **tidak memblokir approval**.

## Acceptance Criteria

### AC-1 — Kelengkapan export
- **Who validates success:** test (assertion integritas) + user
- **Success signal:** ZIP berisi `profile.csv`, `posts.csv`, `messages.csv`, `files.csv`; seluruh record user hadir
- **Failure signal:** ada tipe data hilang, atau baris hilang
- **Insufficient evidence:** "jalan tanpa error" saja
- **Scope boundary most likely misunderstood:** "data sendiri" = data yang user **buat** (bukan data yang melibatkan orang lain)
- **Contract surface most likely missed:** `files.csv` = metadata saja (file biner di-ZIP/ditautkan terpisah)
- **Confirmation status:** `confirmed`
- **Concrete example:** user dgn 3 postingan, 5 pesan terkirim, 2 file → `posts.csv` 3 baris, `messages.csv` 5 baris, `files.csv` 2 baris, `profile.csv` 1 baris

### AC-2 — Integritas data (tanpa silent loss)
- **Who validates success:** test (assertion integritas)
- **Success signal:** jumlah baris tiap CSV == jumlah record user di DB
- **Failure signal:** export "sukses" tapi jumlah baris < jumlah di DB
- **Insufficient evidence:** test struktur saja (kolom ada) tanpa assertion jumlah
- **Scope boundary most likely misunderstood:** integritas = kelengkapan (bukan format/validasi isi)
- **Contract surface most likely missed:** record soft-delete/arsip **dikecualikan** sesuai scope (Ronde 1)
- **Confirmation status:** `confirmed`
- **Concrete example:** DB punya 42 postingan user → `posts.csv` berisi tepat 42 baris data

### AC-3 — Keamanan akses
- **Who validates success:** test + user
- **Success signal:** hanya owner ter-autentikasi yang bisa download; yang lain ditolak
- **Failure signal:** export bisa diunduh tanpa auth, atau oleh user lain
- **Insufficient evidence:** "link bisa dibuka" tanpa uji auth
- **Scope boundary most likely misunderstood:** akses terikat sesi; tanpa link shareable/forwardable
- **Contract surface most likely missed:** cek otorisasi pada endpoint download
- **Confirmation status:** `confirmed`
- **Concrete example:** user B meminta URL export user A → ditolak (403/404)

### AC-4 — Job async export
- **Who validates success:** test + user
- **Success signal:** request return instan; job jalan; download muncul di halaman in-app saat siap
- **Failure signal:** request memblokir/timeout; atau job gagal diam-diam tanpa feedback user
- **Insufficient evidence:** "download pada akhirnya jalan" tanpa penanganan state job
- **Scope boundary most likely misunderstood:** async = non-blocking; user diberi tahu selesai/gagal
- **Contract surface most likely missed:** state gagal job (asumsi inferred: retry + error state)
- **Confirmation status:** `confirmed` (penanganan gagal = assumsi inferred, lihat atas)
- **Concrete example:** user klik "Export" → langsung "Processing" → beberapa saat kemudian "Ready — Download"

## Decision Log (structured capture — I5)

**Ronde 1 — Scope (dimensi: Constraints/privasi)**
- Decision: scope export = profil + data yang user buat (postingan, pesan terkirim, file uploadan).
- Reasoning: sesuai arti "download your data" (ala GDPR = data yang userasilkan); hindari bocor privasi.
- Constraints: data yang melibatkan user lain dikecualikan.
- Non-goals: pesan diterima, konten orang lain.
- Codebase context: greenfield (belum ada repo untuk ditelusuri).
- Open follow-up: tidak ada.

**Ronde 2 — Mekanisme (dimensi: Integration surface/failure modes)**
- Decision: export via **job background** (async), bukan sinkron.
- Reasoning: volume data tak terbatas/tumbuh → sinkron akan timeout/OOM di akun besar; async = standar export GDPR.
- Constraints: butuh infrastruktur job + cara delivery.
- Non-goals: download sinkron instan.
- Codebase context: greenfield.
- Open follow-up: metode delivery (→ Ronde 4).

**Ronde 3 — Struktur CSV (dimensi: Inputs/outputs)**
- Decision: **satu CSV per tipe data** (`profile/posts/messages/files.csv`) → ZIP.
- Reasoning: tiap tipe beda schema; satu file per tipe = bersih, bertype, mudah di-test.
- Constraints: file biner → metadata saja di `files.csv`.
- Non-goals: satu CSV schema-campur; sidecar JSON (overkill MVP).
- Codebase context: greenfield.
- Open follow-up: tidak ada.

**Ronde 4 — Delivery & akses (dimensi: Integration surface/security)**
- Decision: **halaman download in-app**, akses terikat sesi login.
- Reasoning: access control paling krusial utk data pribadi; tanpa link yang bisa bocor/di-forward.
- Constraints: auth sesi wajib; tanpa link email/shareable (MVP).
- Non-goals: link email, URL publik/shareable.
- Codebase context: greenfield.
- Open follow-up: tidak ada.

**Ronde 5 — Definition-of-done (dimensi: Acceptance criteria)**
- Decision: test otomatis + **assertion integritas data** (jumlah baris, kelengkapan).
- Reasoning: risiko #1 = silent data loss; test struktur tidak menangkapnya.
- Constraints: assertion integritas wajib di test.
- Non-goals: verifikasi manual semata; test struktur saja.
- Codebase context: greenfield.
- Open follow-up: tidak ada.

## Machine-Consumable Rules (checklist)

- [x] self-contained (tanpa deixis — tidak ada "itu/fitur ini" tanpa rujukan)
- [x] measurable (AC punya sinyal/jumlah konkret; tanpa "fast"/"robust" telanjang)
- [x] non-goals ada (data user lain, export sinkron, filter scope)
- [x] concrete example per AC (AC-1..AC-4)
- [x] assumptions dilabel "do not silently change; escalate if wrong"

## One-Sentence Goal Restatement

> "User yang login bisa meng-export **seluruh data yang ia miliki** (profil, postingan, pesan terkirim, metadata file uploadan) sebagai ZIP berisi CSV per-tipe-data, yang dihasilkan oleh **job background** dan hanya bisa diunduh dari **halaman in-app ter-autentikasi**, dengan **test ber-assertion integritas** yang menjamin tidak ada data hilang diam-diam."

Membawa implementer lain ke hasil yang sama? → **Ya** (scope, mekanisme, format, delivery, keamanan, DoD eksplisit).

## Execution Sizing Hint

`STANDARD` — provisional. (4 AC, 1 fitur baru + infrastruktur job + halaman export; tanpa migrasi data lama.) Interview tidak menulis final execution profile.

## Confirmation Status legend

- `confirmed` — user eksplisit setuju (Ronde 1–5)
- `inferred` — disimpulkan dari konteks (3 assumsi, non-material, berlabel)
- `open` — tidak ada yang memblokir