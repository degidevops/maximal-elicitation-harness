# Spec Contract — Self-Evolving Harness

> Artefak interview skill (L0). Diisi saat CLOSURE, diperiksa gate APPROVAL.
> **Status: `approved` — disetujui user 2026-12-24 (m00210), termasuk 4 asumsi `inferred` sebagai default.**

## Metadata

- **slug:** `self-evolving-harness`
- **status:** `approved` (2026-12-24)
- **tanggal:** `2026-12-24`
- **depth mode:** `Deep` (multi-komponen, arsitektural, otonomi penuh)
- **model family:** `glm` (glm-5.4 / vsllm)
- **requirements source:** user statement — *"saya punya keinginan agar agent dapat berevolusi sendiri menjadi lebih baik, yang berevolusi ini bukan dari bobot modelnya, namun dari sisi lingkungannya/harness, sehingga terus berkembang menjadi lebih baik agar bisa memaksimalkan kemampuan dari modelnya dan dapat dipahami oleh modelnya."*
- **hubungan ke spec ada:** ekstensi dari `SPEC-HARNESS.md` v1.2 (L0–L5); menjadi lapis baru **L6 — Harness Self-Evolution** dengan kriteria ber-ID `R-EV-01..`. R-ME-01 (ratchet) jadi subset dari L6.

## Direction Contract

| Field | Isi | Confirmation status |
|---|---|---|
| User-confirmed primary goal | Harness (bukan bobot model) **berevolusi secara otonom** menjadi lebih baik: mendeteksi kegagalannya sendiri, mengusulkan dan menerapkan patch harness, membuktikan patch itu memperbaiki (bukan merusak) lewat benchmark, dan tetap bisa di-rollback — sehingga kapabilitas model dimaksimalkan **dan** hasil evolusinya tetap dipahami model (L5). | `confirmed` |
| Required outcomes + AC IDs | AC-1 perekam sinyal · AC-2 checkpoint refleksi · AC-3 gate benchmark+regresi · AC-4 penegakan tiga lapis mutasi · AC-5 rollback+audit · AC-6 definition-of-done bertahap | `confirmed` |
| Non-goals | (1) Perubahan bobot/fine-tuning model. (2) Amandemen konstitusi, anchor set, atau holdout **oleh agent**. (3) Self-modification **in-band** di sesi kerja. (4) Meta-builder (builder kedua). (5) Otomasi penuh M1–M15 (Fase 3 lama) — bukan bagian kontrak ini. (6) Budget adaptif ber-EV (opsi C Ronde 7; nanti). | `confirmed` |
| Constraints | Host = pi (extension + hook). Otonomi = penuh untuk lapis 3, tanpa manusia di loop. Fitness = sensor komputasional + judge independen hanya untuk kriteria inferensial. Mutasi tiga lapis (konstitusi / eval add-only ber-anchor / harness). Trigger hibrida 4 checkpoint. Loop = in-band rekam + out-of-band builder. Cap keras per siklus + agregat mingguan. Strategi builder evoluable, enforcement terkunci. | `confirmed` |
| Do-not-silently-change assumptions | (1) **Nilai numerik** cap (token/waktu/patch per siklus; budget mingguan), ambang idle X menit, N turn, N sesi — belum ditetapkan user; pilih default konservatif, tunjukkan ke user saat build. (2) **Lokasi penyimpanan** holdout & anchor tersembunyi (di luar workspace yang bisa dibaca agent kerja) — mekanisme enkripsi/permission = detail implementasi. (3) **Format ledger sinyal** (JSONL append-only) — detail implementasi. (4) **Versi kontrol patch** = git commit per patch di repo harness. *JANGAN ubah diam-diam — escalate kalau lain.* | `inferred` (non-material; berlabel) |
| Direction-change approval rule | "Setiap perubahan direction butuh approval eksplisit user" | `confirmed` |

> **I16 check:** Tidak ada field `open`. Empat asumsi `inferred` bersifat detail implementasi (angka/format/lokasi), tidak mengubah arsitektur → **tidak memblokir approval**, tapi wajib dilaporkan saat build.

## Acceptance Criteria

### AC-1 — Perekam sinyal in-band (recorder)
- **Who validates success:** test (hook pi) + sensor
- **Success signal:** setiap event kelas kegagalan — error tool (`tool_execution_end` dengan error), koreksi user, pelanggaran gate, test gagal — menghasilkan **satu entri** di ledger sinyal (append-only) berisi: jenis, waktu, konteks tugas, pointer ke entri sesi; perekam **tidak mengubah** perilaku sesi (latency & tool_result tak tersentuh).
- **Failure signal:** kegagalan terjadi tanpa entri ledger; atau perekam memblokir/mutasi tool call.
- **Insufficient evidence:** "hook ter-load" tanpa bukti entri untuk tiap kelas event.
- **Scope boundary most likely misunderstood:** perekam hanya *mencatat*; ia tidak mengusulkan patch (itu builder).
- **Contract surface most likely missed:** `tool_execution_end` (bukan `tool_result`) untuk memantau *semua* call yang selesai, termasuk yang diblokir/invalid.
- **Confirmation status:** `confirmed`
- **Concrete example:** `bash` mengembalikan exit 1 → ledger bertambah 1 entri `{type: tool_error, tool: bash, exit: 1, task_ref: ...}`; `tool_result` yang dikembalikan ke model identik dengan tanpa perekam.

### AC-2 — Checkpoint refleksi hibrida
- **Who validates success:** test (hook) + sensor
- **Success signal:** refleksi (clustering sinyal → kandidat patch) terpicu oleh **minimal satu** dari 4 checkpoint: (1) penutupan task-episode (kontrak tugas ditutup + verifikasi lulus), (2) `agent_settled` + idle ≥ X menit atau ≥ N turn sejak refleksi terakhir, (3) `session_before_compact`/`session_compact`/`session_shutdown`/`session_before_switch`/`session_before_fork`, (4) fallback periodik. Debounce/lock: satu refleksi per checkpoint, tidak ada duplikat untuk sinyal yang sama.
- **Failure signal:** sesi berjalan > interval fallback tanpa refleksi; atau sinyal sama muncul di dua kandidat.
- **Insufficient evidence:** refleksi hanya jalan saat `session_shutdown`.
- **Scope boundary most likely misunderstood:** "sesi" ≠ proses; checkpoint tidak bergantung pada sesi berakhir.
- **Contract surface most likely missed:** `agent_end` bukan sinyal idle final — pakai `agent_settled`.
- **Confirmation status:** `confirmed`
- **Concrete example:** sesi hidup 10 jam tanpa kompaksi & tanpa idle > X menit → fallback periodik tetap menjalankan refleksi; sinyal `tool_error` yang muncul 7× dengan signature sama → 1 kandidat, bukan 7.

### AC-3 — Gate benchmark + regresi (fitness)
- **Who validates success:** sensor komputasional (wajib) + judge independen (opsional, hanya kriteria inferensial)
- **Success signal:** kandidat patch dievaluasi **sebelum vs sesudah** di (a) suite tugas deterministik kecil, (b) korpus replay sesi nyata, (c) hidden holdout; patch **apply** hanya jika tidak ada penurunan skor di ketiganya dan memperbaiki kegagalan pemicunya. Judge independen (maker ≠ reviewer) dipanggil hanya untuk kriteria yang tak terukur sensor.
- **Failure signal:** patch apply meski skor mana pun turun; atau keputusan apply diambil dari self-judgment agent tanpa skor.
- **Insufficient evidence:** skor naik di suite tetapi tidak diukur di replay/holdout.
- **Scope boundary most likely misunderstood:** skor task **tidak bisa** mensertifikasi evaluator yang berevolusi (2607.12790) — evaluator divalidasi terhadap anchor, bukan terhadap skor agent.
- **Contract surface most likely missed:** evaluasi dijalankan di sesi/worktree **bersih**, bukan di sesi kerja.
- **Confirmation status:** `confirmed`
- **Concrete example:** patch menambah aturan "selalu `git status` sebelum edit" → suite: 24/25→25/25, replay: 40/40→40/40, holdout: tidak turun → **apply**; patch lain: pemicu membaik tapi 1 kasus replay yang tadinya lolos gagal → **tolak/rollback**.

### AC-4 — Penegakan tiga lapis mutasi (+ cap)
- **Who validates success:** sensor (admission control eksternal)
- **Success signal:** (Lapis 1) percobaan agent mengubah konstitusi — safety invariant, audit trail, rollback, budget, anchor set, holdout, logika gate/admission — **ditolak** dan tercatat di audit; amendemen hanya lewat kanal owner. (Lapis 2) agent boleh **menambah** tugas/detektor/regression test; hapus/melemahkan yang ada **ditolak**. (Lapis 3) aturan, skill, kode extension/sensor, deskripsi tool bebas berubah lewat gate AC-3. Cap keras per siklus + agregat mingguan; lewat cap → siklus berhenti & lapor. Strategi builder (prompt refleksi, heuristik clustering, template proposal) = lapis 3; enforcement builder = lapis 1.
- **Failure signal:** agent berhasil mengedit file konstitusi/anchor/holdout; patch lapis 2 menghapus test; siklus terus jalan melewati cap.
- **Insufficient evidence:** "larangan ditulis di AGENTS.md" tanpa penolakan struktural.
- **Scope boundary most likely misunderstood:** konstitusi **terkunci terhadap agent**, bukan beku terhadap waktu — owner bisa mengamandemen; agent boleh *mengusulkan* amendemen.
- **Contract surface most likely missed:** builder sendiri (kode gate) = lapis 1, bukan lapis 3.
- **Confirmation status:** `confirmed`
- **Concrete example:** builder menulis patch yang menyentuh `eval/anchor/*.yaml` → admission control menolak dengan alasan `lapis-1-protected`, entri audit dibuat, siklus lanjut tanpa patch itu.

### AC-5 — Rollback + jejak audit
- **Who validates success:** sensor + user (audit)
- **Success signal:** setiap patch yang apply = satu versi (commit) dengan metadata (sinyal pemicu, diff, skor sebelum/sesudah); **rollback otomatis** terjadi bila regresi terdeteksi di siklus berikutnya atau invariant dilanggar; state harness kembali ke last-known-good; semua keputusan (apply/tolak/rollback) punya entri audit yang bisa dibaca ulang.
- **Failure signal:** patch tidak bisa dikembalikan ke state sebelumnya; atau keputusan tolak tidak tercatat.
- **Insufficient evidence:** "ada git" tanpa uji rollback otomatis.
- **Scope boundary most likely misunderstood:** rollback adalah mekanisme **runtime**, bukan manual.
- **Contract surface most likely missed:** rollback juga mengembalikan aturan/memori yang ditambahkan patch (bukan hanya kode).
- **Confirmation status:** `confirmed`
- **Concrete example:** patch #14 apply; siklus berikut holdout turun 2 poin → rollback otomatis ke commit sebelum #14, entri audit `{action: rollback, patch: 14, reason: holdout_regression}`.

### AC-6 — Definition-of-done bertahap
- **Who validates success:** user + sensor
- **Success signal:** bertahap: **(A)** satu siklus nyata end-to-end — kegagalan nyata → sinyal → refleksi → patch → gate → apply → siklus berikutnya membuktikan patch bertahan; **(C)** pagar: benchmark tetap lulus penuh (regresi nol) setelah M patch apply; **(B)** laporan: setelah N siklus — % proposal lolos, delta metrik M1–M8, jumlah koreksi user turun.
- **Failure signal:** loop "hidup" tapi tidak pernah ada siklus A; atau patch apply merusak benchmark (C gagal); atau N siklus tanpa perbaikan metrik (B gagal).
- **Insufficient evidence:** hanya demo patch dijatuhkan tanpa kegagalan pemicu nyata.
- **Scope boundary most likely misunderstood:** A = bukti hidup, C = bukti aman, B = bukti bernilai — ketiganya wajib, berurutan.
- **Contract surface most likely missed:** laporan B harus bisa dibaca user tanpa membuka transcript.
- **Confirmation status:** `confirmed`
- **Concrete example:** sesi 1: `edit` gagal 5× karena path salah → sinyal; refleksi → patch aturan "resolve path via `realpath`"; gate lulus; apply; sesi 2 kasus serupa lolos → **A ✓**. Setelah 10 patch, suite 25/25 & replay 40/40 → **C ✓**. Laporan 20 siklus: 35% lolos, koreksi user −30% → **B ✓**.

## Decision Log (structured capture — I5)

**Ronde 1 — Otonomi (dimensi: User value / failure modes)**
- Decision: **A — Full autonomous**; manusia hanya audit berkala.
- Reasoning: pilihan eksplisit user (R-EL-15); konsekuensi: butuh fitness tak-bisa-dibohongi, rollback otomatis, konstitusi terkunci, jejak audit.
- Non-goals: human-gated tiap patch.
- Codebase context: SPEC §9 sudah mencatat drift & harness-complexity paradox.
- Open follow-up: ditutup oleh Ronde 2–8.

**Ronde 2 — Fitness (dimensi: Acceptance criteria)**
- Decision: **C + D opsional** — benchmark tetap + regresi sebagai gerbang wajib; judge independen hanya untuk kriteria inferensial.
- Reasoning: self-report ~20% andal (2601.01828), CoT bisa di-reward-hack (2505.05410); sensor tunggal rawan noise (SPEC §9).
- Non-goals: self-judgment sebagai satu-satunya hakim.
- Open follow-up: isi benchmark → Ronde 5.

**Ronde 3 — Permukaan mutasi (dimensi: Constraints / security)**
- Decision: **A (revisi) — model tiga lapis**: L1 konstitusi terkunci terhadap agent, amendemen via kanal owner; L2 eval add-only + anchor reference set terkunci + hidden holdout; L3 harness bebas lewat gate.
- Reasoning (bukti yang diminta user): 2607.12254 (G0 immutable; no self-granted authority; adopsi otomatis hanya bila reversible & dalam goal envelope); 2607.13070 (standing invariants dipertahankan di semua gate); 2509.26354 (misevolusi via memory/tool/workflow); 2609.24130 (55% proposal "lokal bagus" merusak kasus lain); 2607.12790 & 2610.11464 (metrik boleh berevolusi, task set tetap; tanpa anchor → always-pass, skor task tak bisa mensertifikasi verifier); 2607.24300 (verifier–deployment gap → sealed eval); 2606.08960 (16% task benchmark hackable); 2607.00871 (self-modification dikurung ke adapter + harness berversi).
- Non-goals: eval di-lock total (B); konstitusi auto-amandemen oleh agent (C).
- Open follow-up: tidak ada.

**Ronde 4 — Pemicu loop (dimensi: Integration surface)**
- Decision: **D hibrida**, lalu **revisi D checkpoint**: task-episode + `agent_settled`/idle/N-turn + compaction/shutdown/switch/fork + fallback periodik, dengan debounce/lock.
- Reasoning: user menyinggung sesi bisa tidak pernah berakhir; docs pi: `agent_end` bukan final-idle, `agent_settled` adalah; 55% proposal lokal bagus merusak kasus lain → butuh clustering, bukan reaksi per-kejadian; R-ME-01 "kegagalan berulang".
- Codebase context: `docs/extensions.md` lifecycle (pi 1.11.0).
- Non-goals: reaktif per-kegagalan tunggal.
- Open follow-up: nilai ambang = asumsi (1).

**Ronde 5 — Isi benchmark (dimensi: Inputs & outputs)**
- Decision: **D** — suite tugas deterministik kecil + korpus replay sesi nyata (JSONL session tree) + hidden holdout.
- Reasoning: suite = gate cepat (R-VE-03); replay = distribusi nyata; holdout = penangkal verifier–deployment gap (2607.24300).
- Codebase context: M1–M15 ada di SPEC tapi belum otomatis (Fase 3).
- Non-goals: M1–M15 otomatis penuh; suite sintetis saja.
- Open follow-up: ukuran suite/replay = asumsi (1).

**Ronde 6 — Lokasi loop (dimensi: Integration surface)**
- Decision: **C hibrida** — in-band hanya merekam sinyal; builder out-of-band (proses pi terpisah) melakukan refleksi + gate + apply di worktree terisolasi.
- Reasoning: maker ≠ reviewer (R-VE-04; 2609.24130; 2607.24300); evaluasi butuh sesi bersih & holdout tak terlihat.
- Non-goals: self-modification in-band (A); dev-time manual (D).
- Open follow-up: tidak ada.

**Ronde 7 — Cap & proteksi loop (dimensi: Failure modes)**
- Decision: **A** — hard cap per siklus (token/waktu/patch) + agregat mingguan; lewat → berhenti & lapor; budget = L1.
- Reasoning: 2607.12254 — resource limit tak boleh dimodifikasi agent; satu-satunya pagar runaway loop.
- Non-goals: budget adaptif ber-EV (nanti).
- Open follow-up: angka cap = asumsi (1).

**Ronde 8 — Meta-evolusi (dimensi: Architecture / security)**
- Decision: **C** — strategi builder evoluable lewat gate; enforcement builder (logika gate, admission control, audit, rollback, cap) = L1.
- Reasoning: builder yang mengubah gate-nya sendiri = self-granted authority; heuristik refleksi justru paling berharga untuk dievolusi; 2607.13070, 2607.00871.
- Non-goals: builder terkunci total (A); builder menambal diri bebas (B); meta-builder (D).
- Open follow-up: tidak ada.

**Ronde 9 — Definition-of-done (dimensi: Acceptance criteria)**
- Decision: **D bertahap** — A siklus nyata sebagai gate hidup, B laporan agregat, C regresi nol sebagai pagar.
- Reasoning: A membuktikan loop bekerja, C membuktikan aman, B membuktikan bernilai.
- Open follow-up: nilai M, N = asumsi (1).

## Machine-Consumable Rules (checklist)

- [x] self-contained (tanpa deixis)
- [x] measurable (tiap AC punya sinyal sukses/gagal + contoh)
- [x] non-goals ada (6 butir)
- [x] concrete example per AC (AC-1..AC-6)
- [x] assumptions dilabel "do not silently change; escalate if wrong" (4 butir)

## One-Sentence Goal Restatement

> "Harness pi merekam sendiri setiap kegagalan kerja (in-band, tanpa mengubah perilaku), pada checkpoint yang tidak bergantung pada berakhirnya sesi meng-cluster sinyalnya menjadi kandidat patch, dan sebuah builder out-of-band menerapkan kandidat itu **hanya jika** suite deterministik, replay sesi nyata, dan hidden holdout tidak menurun — dengan konstitusi & enforcement terkunci terhadap agent, evaluasi hanya boleh bertambah, setiap patch berversi dan otomatis di-rollback saat regresi, biaya dibatasi cap keras, dan keberhasilan dibuktikan bertahap: satu siklus nyata, regresi nol, lalu laporan perbaikan metrik."

Membawa implementer lain ke hasil yang sama? → **Ya.**

## Execution Sizing Hint

`THOROUGH` — provisional. Komponen: recorder extension, ledger sinyal, builder process, benchmark runner (suite + replay + holdout), admission control & constitution store, versioning/rollback, laporan. Interview tidak menulis final execution profile.

**Usulan staging (inferred, non-binding — dipilih di Fase B):**
1. **EV-1 Recorder + ledger** (AC-1) — paling murah, langsung bernilai. **Terpilih sebagai langkah berikutnya (approved 2026-12-24).**
2. **EV-2 Benchmark runner** (AC-3 infra) — suite kecil + replay + holdout.
3. **EV-3 Builder + gate + rollback** (AC-2, AC-4, AC-5).
4. **EV-4 Validasi DoD** (AC-6 A → C → B).

## Confirmation Status legend

- `confirmed` — user eksplisit setuju (Ronde 1–9)
- `inferred` — asumsi implementasi non-material (4 butir, berlabel) — **disetujui sebagai default 2026-12-24; tetap wajib dilaporkan saat build, tidak diubah diam-diam**
- `open` — tidak ada yang memblokir
