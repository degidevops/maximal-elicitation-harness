# Template Kontrak Spec (Direction Contract + Spec Artifact)

> Artefak yang dihasilkan interview (CLOSURE) dan diperiksa gate APPROVAL.
> Di Fase 2, extension membaca `status` untuk enforcement (R-EL-13): eksekusi
> tool diblokir sampai `status: approved`. Downstream planning/execution
> menyalin blok Direction Contract TANPA merekonstruksi chat history.

---

## Metadata

- **slug:** `<nama-tugas-slug>`
- **status:** `draft` | `approved` | `rejected`
- **tanggal:** `<YYYY-MM-DD>`
- **depth mode:** `Quick` | `Standard` | `Deep`
- **model family:** `<mis. claude-opus / gpt-4o / qwen>` (utk profil comprehensibility, Keputusan 5c)
- **requirements source:** `<user statement / issue / doc — kutip verbatim_short>`

## Direction Contract

| Field | Isi | Confirmation status |
|---|---|---|
| User-confirmed primary goal | `<1 kalimat>` | `confirmed` |
| Required outcomes + AC IDs | `<AC-1, AC-2, ...>` | `confirmed` |
| Non-goals | `<apa yang TIDAK dikerjakan>` | `confirmed` |
| Constraints | `<stack/perf/security/kompat>` | `confirmed` |
| Do-not-silently-change assumptions | `<daftar; "escalate if wrong">` | `confirmed`/`open` |
| Direction-change approval rule | "Setiap perubahan direction butuh approval eksplisit user" | `confirmed` |

> **I16:** field dengan status `inferred`/`open` yang bisa mengubah
> behavior/architecture/data/security/scope **MEMBLOK approval** sampai user
> konfirmasi.

## Acceptance Criteria (per-AC block)

Untuk setiap AC-`<n>`:
- **Who validates success:** `<user / test / lint / sensor>`
- **Success signal:** `<apa yang terlihat jika berhasil>`
- **Failure signal:** `<apa yang terlihat jika gagal>`
- **Insufficient evidence:** `<bukti apa yang tidak cukup>`
- **Scope boundary most likely misunderstood:** `<batas yang sering salah paham>`
- **Contract surface most likely missed:** `<antarmuka yang sering terlewat>`
- **Confirmation status:** `confirmed` | `inferred` | `open`
- **Concrete example:** `<input> → <expected output>`

## Decision Log (structured capture)

Per keputusan material:
- **Decision:** `<keputusan>`
- **Reasoning:** `<kenapa>`
- **Constraints:** `<batasan yang memengaruhi>`
- **Non-goals:** `<yang sengaja tidak>`
- **Codebase context:** `<fakta repo relevan>`
- **Open follow-up:** `<pertanyaan terbuka>`

## Machine-Consumable Rules (checklist)

- [ ] self-contained (tanpa deixis)
- [ ] measurable (tanpa "fast"/"robust" telanjang)
- [ ] non-goals ada (atau user konfirmasi tidak ada)
- [ ] concrete example per AC
- [ ] assumptions dilabel "do not silently change; escalate if wrong"

## One-Sentence Goal Restatement

> `<Kalimat yang akan membawa implementer lain ke hasil yang sama>`

## Execution Sizing Hint

`LIGHT` | `STANDARD` | `THOROUGH` | `UNKNOWN` — provisional; interview tidak
menulis final execution profile.

## Confirmation Status legend

- `confirmed` — user eksplisit setuju
- `inferred` — disimpulkan dari fakta/konteks (perlu konfirmasi jika material)
- `open` — belum terjawab (memblok approval jika mengubah behavior/architecture/data/security/scope)