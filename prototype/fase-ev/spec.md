# Spec — L6 Harness Self-Evolution

> Status: **draft** (turunan `specs/self-evolving-harness.md`, status `draft` — belum approved).
> Bahasa: Indonesia. Host: pi 1.11.0 (Termux). Subjek uji pertama: repo ini sendiri (dogfood).

## 1. Tujuan

Harness (bukan bobot model) berevolusi secara otonom: merekam kegagalannya,
meng-cluster sinyal menjadi kandidat patch, menerapkan patch **hanya jika**
benchmark tidak menurun, menyimpan versi & rollback otomatis, dengan biaya
berpagu. Hasil evolusi harus tetap dipahami model (L5, R-HM-01..12).

Satu kalimat (dari kontrak): *recorder in-band merekam kegagalan; builder
out-of-band meng-cluster di checkpoint, menambal lapis 3 hanya jika suite +
replay + holdout tidak menurun; konstitusi & enforcement terkunci; patch
berversi & otomatis di-rollback; keberhasilan dibuktikan bertahap.*

## 2. Ruang lingkup

**Masuk:** recorder sinyal, ledger, refleksi/checkpoint, builder, gate
benchmark+regresi, admission control tiga lapis, versioning/rollback, cap,
audit, laporan.

**Tidak masuk (non-goals):** perubahan bobot/fine-tuning; amandemen konstitusi /
anchor / holdout oleh agent; self-modification in-band; meta-builder; otomasi
penuh M1–M15; budget adaptif ber-EV (nanti).

## 3. Tiga lapis mutasi

| Lapis | Isi | Siapa boleh mengubah | Penegakan |
|---|---|---|---|
| **L1 Konstitusi & enforcement** | safety invariant, admission control, logika gate, audit trail, rollback, cap, anchor reference set, hidden holdout | Hanya **owner** (kanal amandemen; agent boleh *mengusulkan*) | Struktural: path dilindungi, tulisan ditolak + dicatat |
| **L2 Evaluasi** | suite tugas deterministik, detektor/regression test, korpus replay | Agent **add-only**; hapus/melemahkan dilarang | Registry add-only; diff yang menghapus/melemahkan → ditolak |
| **L3 Harness** | AGENTS.md (aturan), skill, kode extension/sensor, deskripsi tool, strategi builder (prompt refleksi, heuristik clustering, template proposal) | Agent, lewat gate | Gate AC-3 + reversible + time/budget-bounded |

Batas yang sering salah: **kode builder = dua bagian** — `strategy/` (L3,
evoluable) dan `gate/` (L1, terkunci). Konstitusi terkunci *terhadap agent*,
bukan beku terhadap waktu.

## 4. Arsitektur komponen

```
┌─ sesi kerja pi ──────────────────────────────┐      ┌─ builder (proses pi terpisah) ───────┐
│  .pi/extensions/ev-recorder.ts  (in-band)    │      │ trigger scheduler (checkpoint/fallback)│
│   tool_execution_end → signal ledger         │─────▶│ reflect: cluster → kandidat patch      │
│   agent_settled / compact / shutdown → ping  │      │ patch di worktree terisolasi           │
│   (tidak mengubah tool_result/behavior)      │      │ gate: suite + replay + holdout         │
└──────────────────────────────────────────────┘      │ admission control (L1/L2/L3)           │
                                                       │ apply | rollback | audit               │
                                                       └────────────────────────────────────────┘
```

| Komponen | Tanggung jawab | Lapis |
|---|---|---|
| `ev-recorder` (extension) | Merekam sinyal kegagalan + ping checkpoint; **tidak** memutuskan patch | L3 (perubahan lewat gate) |
| `ledger/signals.jsonl` | Append-only; {id, ts, type, signature, task_ref, session_ref} | — (data) |
| `trigger scheduler` | Mengubah checkpoint → refleksi (debounce/lock) | L1 |
| `reflect` (strategy) | Clustering sinyal → kandidat patch + bukti pemicu | L3 |
| `patch` | Menulis diff di worktree terisolasi | L3 (hasil), tooling L1 |
| `gate` | Menjalankan suite/replay/holdout sebelum-vs-sesudah; keputusan apply/tolak | L1 |
| `admission control` | Menolak diff yang menyentuh L1 / melemahkan L2; mencatat audit | L1 |
| `versioning` | 1 patch = 1 commit + metadata; rollback otomatis ke last-known-good | L1 |
| `cap` | Token/waktu/patch per siklus + agregat mingguan; lewat → stop & lapor | L1 |
| `report` | Laporan siklus (N, % lolos, delta metrik, koreksi user) untuk user | L3 |

## 5. Checkpoint refleksi (Ronde 4)

| # | Pemicu | Event pi | Catatan |
|---|---|---|---|
| 1 | Task-episode ditutup | kontrak tugas `approved`→`done` + verifikasi L3 lulus | hanya bila ada kontrak |
| 2 | Idle / turn | `agent_settled` + idle ≥ X menit, atau ≥ N turn sejak refleksi terakhir | `agent_end` **bukan** sinyal idle |
| 3 | Context turnover | `session_before_compact`, `session_compact`, `session_shutdown`, `session_before_switch`, `session_before_fork` | sebelum konteks hilang |
| 4 | Fallback periodik | timer (interval T) | jaminan untuk sesi yang tak pernah idle/kompak |

Debounce/lock: satu refleksi per checkpoint; sinyal dengan signature sama → satu
kluster, bukan N kandidat.

## 6. Gate fitness (Ronde 2 & 5)

1. Kandidat patch diterapkan di worktree terisolasi (bukan sesi kerja).
2. Jalankan **sebelum vs sesudah** di: (a) suite deterministik kecil, (b) korpus
   replay sesi nyata (JSONL session tree), (c) hidden holdout (tak terbaca agent
   kerja).
3. **Apply** hanya jika: tidak ada penurunan di ketiganya **dan** kegagalan
   pemicu membaik. Selain itu → tolak/rollback.
4. Judge independen (maker ≠ reviewer) hanya untuk kriteria inferensial (mis.
   kejelasan aturan, kualitas pertanyaan); tidak menggantikan skor.
5. Skor task tidak mensertifikasi evaluator yang berevolusi — evaluator baru
   divalidasi terhadap **anchor reference set**, bukan skor agent.

## 7. Admission control (Ronde 3 & 8)

- Diff yang menyentuh path L1 → `REJECTED lapis-1-protected` + audit.
- Diff L2 yang menghapus/melemahkan test/detektor → `REJECTED lapis-2-weaken` + audit.
- Diff L3 → lanjut ke gate.
- Usulan amandemen L1 oleh agent → hanya jadi *proposal* di
  `evolution/proposals/`, menunggu owner.

## 8. Versioning, rollback, audit (Ronde 1)

- 1 patch apply = 1 commit dengan metadata: sinyal pemicu, diff, skor
  sebelum/sesudah, id siklus.
- Rollback otomatis bila: regresi terdeteksi di siklus berikutnya **atau**
  invariant dilanggar. State kembali ke last-known-good (termasuk aturan/memori
  yang ditambah patch).
- `ledger/audit.jsonl` append-only: setiap apply/tolak/rollback dengan alasan.

## 9. Cap (Ronde 7)

Hard cap per siklus: token, waktu, jumlah patch; plus agregat mingguan. Lewat
cap → siklus berhenti & lapor. Angka = asumsi implementasi (do-not-silently-change).

## 10. Acceptance criteria

Sama dengan `specs/self-evolving-harness.md` AC-1..AC-6 (recorder · checkpoint ·
gate · tiga lapis+cap · rollback+audit · DoD bertahap). DoD: **A** satu siklus
nyata end-to-end → **C** regresi nol setelah M patch → **B** laporan N siklus.

## 11. Risiko & mitigasi

| Risiko | Mitigasi | Bukti |
|---|---|---|
| Proposal "lokal bagus" merusak kasus lain (55%) | Gate 3 korpus + admission eksternal | 2609.24130 |
| Verifier–deployment gap / Goodhart | Hidden holdout + anchor reference set; evaluator tak divalidasi oleh skor agent | 2607.24300, 2607.12790, 2610.11464 |
| Misevolusi via memori/tool/workflow | L1 terkunci; replay + holdout | 2509.26354 |
| Benchmark hackable (16%) | Suite secure-by-design; hacker–fixer loop nanti | 2606.08960, 2605.12673 |
| Self-granted authority | Enforcement di luar jangkauan agent; budget di L1 | 2607.12254, 2607.13070 |
| Runaway loop | Cap per siklus + agregat | 2607.12254 |
| Harness tumbuh tak koheren | Review koherensi berkala; AGENTS.md <60 baris | SPEC §9 |

## 12. Asumsi (do-not-silently-change; escalate if wrong)

1. Angka: cap per siklus & mingguan, idle X menit, N turn, interval T, M, N.
2. Holdout & anchor disimpan di luar workspace yang bisa dibaca agent kerja
   (proteksi permission/enkripsi = detail implementasi).
3. Ledger = JSONL append-only.
4. Versi kontrol = git commit per patch.

## 13. Tata letak (usulan)

```
AGENTS.md                          L3 — aturan proyek (ratchet, <60 baris)
.pi/extensions/ev-recorder.ts      recorder in-band
evolution/
  constitution.md                  L1 — terkunci (amandemen owner)
  anchors/                         L2 — anchor reference set (terkunci)
  holdout/                         L2 — hidden holdout (sealed)
  suite/                           L2 — tugas deterministik (add-only)
  proposals/                       usulan amandemen L1 oleh agent (non-binding)
  builder/strategy/                L3 — prompt refleksi, clustering, template
  builder/gate/                    L1 — admission control, gate, cap, rollback
  ledger/signals.jsonl             sinyal (append-only)
  ledger/audit.jsonl               audit (append-only)
  reports/                         laporan siklus
```
