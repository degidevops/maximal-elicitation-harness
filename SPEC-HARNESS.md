# SPEC-HARNESS — Spesifikasi Kebutuhan Harness "Maksimal-Elicitation"

**Versi:** 1.1-draf · **Tanggal:** 2026-12-21 · **Bahasa:** Indonesia
**Status:** Draf untuk review — belum disetujui
**Basis riset:** `NOTES.md` di direktori yang sama (semua klaim empiris di dokumen ini punya sumber di sana)

> **Changelog v1.1** (2026-12-21): menambah dimensi **harness self-comprehensibility**
> (model memahami harness-nya sendiri) atas insight user: keluarga kriteria baru
> **R-HM-01..08** (L5 Harness Meta-Awareness), prinsip **P13**, metrik **M10–M13**,
> baris risiko, mapping pi, dan referensi tambahan. Riset lengkap: `NOTES.md` §8.

---

## 1. Ringkasan Eksekutif

Tujuan: mendefinisikan kriteria harness (lapisan runtime pembungkus LLM) yang
memungkinkan model/agent mengeluarkan **seluruh kemampuan dan kapabilitasnya
secara maksimal**, dengan dua gerbang kunci yang user tekankan:

1. **Gerbang Elicitation (reverse prompting)** — agent bertanya dulu, menebak
   kemudian (lebih tepat: tidak menebak sama sekali) — mencegah *assumption
   hallucination*.
2. **Gerbang Grounding** — setiap klaim faktual harus bersumber dari output
   tool — mencegah *factual hallucination*.

Bukti bahwa harness adalah penentu utama kapabilitas yang terlihat:

- Studi Synopticon (Mei 2026): **64 pasang model-sama/harness-beda** di 9
  benchmark — selisih median **15,6 pp**, rata-rata 18,6 pp, p90 37,3 pp,
  maksimum **48 pp**. Contoh: o4-mini di SWE-bench Verified Mini **6% → 54%**
  hanya karena ganti harness (HAL Generalist → SWE-Agent). Claude Opus 4.5 di
  CORE-Bench Hard: 42,2% (CORE-Agent) vs 77,8% (Claude Code) = +35,6 pp.
- 34 dari 36 pasang model-sama: scaffold terspesialisasi > agent generik.
- Lapisan harness menyumbang **30–50% skor** pada benchmark yang belum
  konvergen, dan selisihnya **melebar +2,6 pp per rilis model** (OLS).
- Biaya tidak berkorelasi: pair murah ($1–10/tugas) tetap menghasilkan
  selisih 5–25 pp. Jadi harness bagus ≠ mahal.

Bukti bahwa elicitation adalah leverage yang terukur:

- **ICLR 2025 (Active Task Disambiguation):** pertanyaan berbasis *Expected
  Information Gain* (EIG) menaikkan akurasi code-gen GPT-3.5 di HumanEval dari
  44,1% → **85,6%** dalam 4 ronde; GPT-4o-mini 71,0% → 83,8%; Llama3-8B
  34,8% → 75,5%. Pertanyaan terbuka > pertanyaan biner. Elicitation membantu
  bahkan saat tugas sebenarnya tidak ambigu.
- **ACL 2026 Findings (SAGE-Agent):** skoring EVPI−Cost + ambiguitas terstruktur
  atas domain parameter tool → coverage 59,73% (vs 45,60% baseline elicitation
  ICLR) dengan **1,39 pertanyaan** (vs 3,42; pengurangan 45,7–59,4%);
  training uncertainty-weighted GRPO menaikkan akurasi When2Call 36,5% → 65,2%
  (model 3B > model 7B standar: 65,2% vs 45,1% — **kualitas sinyal > skala**).
- **EMNLP 2025 (AwN/NoisyToolBench):** karena objektif next-token prediction,
  LLM agent **cenderung mengarang argumen yang hilang** → hallucination &
  risiko. Framework "tanya saat perlu" (AwN) mengungguli CoT dan DFSDT baik
  akurasi maupun efisiensi (pertanyaan tak relevan turun drastis, mis.
  claude-3.5: Re 2,64 → 0,18).
- **SDEpedia (praktik):** 5 asumsi implisit @p=0,6 → peluang semua benar hanya
  **7,8%**; 5 pertanyaan (30–60 detik user) mengompresi 32 interpretasi menjadi
  1; sweet spot **3–7 pertanyaan**, >7 → *form abandonment*.

Dimensi ketiga yang menambah (insight user, 2026-12-21): harness juga harus
**dipahami sepenuhnya oleh model itu sendiri**. Riset menunjukkan model tidak
otomatis memahami runtime-nya: agent di dalam hermes-agent tidak tahu framework
apa yang menjalankannya lalu mengarang jawaban dari training prior (issue
#24154); aturan yang masih *terlihat* di konteks pun dilanggar 32,8–38,1% dari
run (arXiv 2612.09551 — "recognition-execution gap"); kompaksi diam-diam
menghapus constraint yang tadinya dipatuhi (0% → 30–59% violation, arXiv
2606.22528 — "governance decay"); dan harness yang lebih verbose justru
menurunkan VTSR model chat 29–38 pp (arXiv 2605.26731 — "harness-complexity
paradox"). "A model judges a harness by what it is told about it" (ADK-Rust).
Karena itu spec ini menambah keluarga kriteria **R-HM** (L5 Harness
Meta-Awareness): self-description yang di-generate dari harness yang berjalan,
introspeksi runtime, deskripsi tool sebagai kontrak, proximity + pinning +
enforcement struktural untuk aturan, dan verbosity yang tier-aware.

**Implikasi desain:** harness maksimal-elicitation = infrastruktur eksekusi
(loop, tools, konteks, kontrol — 4 elemen konstitutif arXiv 2606.10106)
**+** tiga lapis pendukung: dua gerbang di atas yang **ditegakkan secara
struktural oleh harness**, bukan hanya prompt, **+** harness yang menjelaskan
diri dan batasnya kepada model secara akurat. Pelajaran Arize/Synopticon:
perilaku yang bisa diabaikan model harus menjadi struktur yang tidak bisa
diabaikan; pelajaran 2612.09551: struktur pun harus diperkuat proximity +
pinning karena recognition ≠ execution.

---

## 2. Definisi dan Ruang Lingkup

**Harness** (definisi konstitutif, arXiv 2606.10106): lapisan runtime yang
menginstansiasi tepat 4 elemen — (i) **agent loop** (penalaran→aksi→observasi),
(ii) **antarmuka tool**, (iii) **manajemen konteks**, (iv) **mekanisme kontrol**
(batas, verifikasi, aksi deterministik → trustworthy, auditable, contained).

**Maksimal-elicitation** (definisi operasional dokumen ini): harness yang
memaksimalkan *expected capability yang terekspos* = f(kapabilitas model,
ketepatan spesifikasi tugas, kualitas grounding, kekuatan verifikasi), dengan
biaya interaksi user yang dibatasi (≤7 pertanyaan per tugas interaktif).

**Di luar scope:** training model (RLHF/DPO/GRPO), benchmark internal, UI chat.

**Asumsi platform:** di-prototipe di atas **pi** (MIT, v1.10.0) sebagai host;
spesifikasi ini sengaja platform-neutral — pi disebut hanya sebagai mapping
implementasi (§8).

---

## 3. Prinsip Desain (dari riset)

| # | Prinsip | Sumber |
|---|---------|--------|
| P1 | Harness adalah unit kapabilitas, bukan model saja: "a decent model with a great harness beats a great model with a bad harness" | Osmani 2026; Synopticon |
| P2 | Elicitation eksplisit > penalaran implisit: LLM lemah menilai kualitas pertanyaan, kuat menalar atas solusi yang disampel → sampalkan solusi, pilih pertanyaan yang mempartisi ruang solusi | ICLR 2025 |
| P3 | Tanya yang paling mengurangi ambiguitas, bukan yang paling cepat menuju solusi; jangan gunakan interview untuk membujuk user ke implementasi | oh-no-harness |
| P4 | Brownfield-first: fakta dari repo/kode dikumpulkan dengan tool SEBELUM bertanya ke user; fakta ≠ keputusan; keputusan selalu ke user judgment | oh-no-harness I3/I4 |
| P5 | Setiap kesalahan → aturan permanen (ratchet); setiap aturan harus traceable ke kegagalan spesifik | Osmani; Böckeler |
| P6 | Guides (feedforward) + Sensors (feedback) harus together; sensor paling kuat bila pesan errornya mengandung instruksi koreksi untuk LLM | Böckeler |
| P7 | Tool fokus > banyak: ~10 tool fokus > 50 tool tumpang tindih (deskripsi tool masuk setiap request) | Osmani |
| P8 | Konteks itu sumber rot: kompaksi + offload ke filesystem + progressive disclosure + full reset dengan hand-off terstruktur | Osmani/Anthropic |
| P9 | Trust the model: sistem prompt minimal justru bekerja lebih baik; perilaku dijaga struktur, bukan ceramah | Arize 2026 |
| P10 | Kualitas sinyal > skala model: elicitation terstruktur membuat model kecil > model besar tanpa struktur | SAGE ACL 2026 |
| P11 | UNKNOWN > false confidence; "tidak tahu" adalah first-class state | oh-no-harness I10; SAGE τ |
| P12 | Pertanyaan murah sekarang, mahal nanti sebagai rework | chancery.dev |
| P13 | Model menilai harness dari apa yang diberitahukan harness itu: self-description harus **di-generate dari harness yang sedang berjalan** (bukan prosa tulis tangan yang basi), kecil, stabil, dengan cakupan safety eksplisit; aturan yang terlihat pun belum pasti dipatuhi → proximity + pinning + enforcement struktural | ADK-Rust; Hermes #24154; arXiv 2612.09551; 2606.22528 |

**Catatan tensi P9 ↔ P13:** P9 (trust the model, prompt minimal) dan P13
(self-description) tidak bertentangan bila self-description dijaga **kecil**
(pola ≤6 KiB ADK-Rust) dan detailnya di-**disclose on-demand** (tool help /
introspeksi) — minimalis bukan berarti diam. Verbosity harus tier/type-aware:
model chat bisa dirugikan harness verbose (2605.26731).

---

## 4. Kriteria Fungsional

Format: `ID — kriteria (rasional) — sumber`. Semua kriteria bersifat
*testable*: §7 mendefinisikan cara evaluasinya.

### L0 — Elicitation Gate (reverse prompting)

- **R-EL-01 Gerbang kompleksitas.** Sebelum eksekusi, harness mengklasifikasi
  request: *concrete* (file spesifik, perintah gagal, acceptance criteria
  testable) → langsung eksekusi; *underspecified* → masuk mode interview.
  (Mencegah over-questioning di tugas trivial.) — oh-no-harness ROUTE;
  SDEpedia (analisis 5–12 asumsi implisit → filter 5–7 berdampak terbesar).
- **R-EL-02 Budget pertanyaan.** 3–7 pertanyaan per tugas interaktif
  (sweet spot 5); >7 → tugas dipecah jadi sub-tugas dulu; <3 → asumsi tidak
  cukup terungkap. — SDEpedia (p^n; form abandonment).
- **R-EL-03 Pemilihan pertanyaan berbasis informasi.** Pertanyaan dipilih yang
  memaksimalkan pengurangan ambiguitas (EIG-style: mempartisi ruang solusi
  menjadi subset seimbang), bukan yang paling cepat menghasilkan desain.
  Pertanyaan either/or lebih baik saat mungkin ("React, Vue, atau HTML polos?"
  > "Framework apa?"). — ICLR 2025 (BED/EIG); SDEpedia (either/or heuristic);
  oh-no-harness (weakest dimension first).
- **R-EL-04 cakupan 5 dimensi.** Pertanyaan mencakup: **scope** (prioritas
  tertinggi, ~40% rework), **kriteria penerimaan/success** (paling sering
  kosong; framing negatif: "apa yang membuat Anda menolak ini pada pandangan
  pertama?"), **constraints teknis** (dealbreakers), **gaya/rasa** (tidak bisa
  dipelajari dari kode), **integrasi & failure modes**. — SDEpedia;
  oh-no-harness Ambiguity Ledger (7 dimensi: user value; target user/caller;
  inputs & outputs; constraints; acceptance criteria; integration surface;
  failure modes, skor 0–5, 4–5 = blocking).
- **R-EL-05 Routing source-of-truth.** Fakta yang bisa dijawab kode/repo
  → dikumpulkan agent dengan tool (brownfield-first), dicatat sebagai fakta
  dengan path context; keputusan perilaku/scope/acceptance → user judgment;
 混合 → tampilkan fakta dulu, user yang memutuskan. Jangan pernah bertanya
  hal yang sudah dijawab kode. — oh-no-harness I4; SDEpedia (template task
  disesuaikan fakta repo).
- **R-EL-06 Kriteria berhenti.** Berhenti bertanya saat nilai marjinal
  informasi < biaya: `max_q [EVPI(q) − Cost(q)] < α· viability` (α≈0,1);
  biaya mencakup redundansi (λ≈0,5 terhadap aspek yang sudah ditanya).
  Viabilitas ≥ τ → langsung eksekusi tanpa bertanya. — SAGE ACL 2026
  (Theorem 1: terminasi finit; ablation λ: 0→0,5 mengurangi #pertanyaan 18–27%
  dengan deviasi metrik <3%).
- **R-EL-07 Satu pertanyaan per ronde + capture terstruktur.** Tiap ronde:
  identifikasi dimensi terlemah → routing → SATU pertanyaan fokus → jawab →
  capture (Decision/Reasoning/Constraints/Non-goals/Context/Open follow-up) →
  perbarui ledger → persist snapshot. Koreksi atas scope boundary/non-goal
  dianggap material walau satu kalimat. — oh-no-harness I5 + per-round loop.
- **R-EL-08 Guard ritme.** Setelah 3 jawaban berturut-turut yang berasal dari
  fakta (bukan keputusan user), pertanyaan berikutnya wajib routed ke user
  judgment; hitungan reset saat user memberi keputusan. — oh-no-harness I6.
- **R-EL-09 Cek asumsi tersembunyi.** Di tiap transisi milestone, jalankan
  persona check 3 sudut: *researcher* (fakta apa yang hilang), *contrarian*
  (apa yang membuat ini salah), *simplifier* (apa yang overbuilt) → ≤3
  kandidat pertanyaan, tanya ≤1, sisanya dicatat. — oh-no-harness.
- **R-EL-10 Fast-close saat lelah.** Bila jawaban user jadi singkat/mendelegasi
  ("terserah kamu"), hentikan pushing; tawarkan **daftar asumsi terenumerasi**
  yang bisa di-approve/dikoreksi dalam satu langkah. — oh-no-harness.
- **R-EL-11 Kontrak spesifikasi (prompt contract).** Closure menghasilkan
  artefak: **Direction Contract** (sumber requirement; goal terkonfirmasi
  user; outcome + AC ID; non-goals; constraints; asumsi "do-not-silently-
  change"; aturan approval perubahan arah; status konfirmasi) + acceptance
  criteria dengan **ID stabil**, contoh konkret (input→output), bahasa
  measurable (tanpa "fast"/"robust" telanjang), self-contained (tanpa deiksisi).
  Field Direction Contract yang inferred/open dan bisa mengubah perilaku/
  arsitektur/data/keamanan/scope **memblokir approval** sampai user konfirmasi.
  — oh-no-harness I16 + Spec Closure Gate; SDEpedia prompt-contracts.
- **R-EL-12 Approval dua fase (HARD-GATE).** Fase 1: user me-review spec.
  Fase 2: user memilih langkah berikutnya. Tidak ada eksekusi/planning skill
  dipanggil sebelum user memilih secara eksplisit. — oh-no-harness I12.
- **R-EL-13 Ditegakkan harness, bukan prompt.** Gerbang L0 di-enforce oleh
  mekanisme kontrol harness (extension/tool-gate): tool eksekusi diblokir
  sampai status spec = approved; spec dipersist di session log agar selamat
  dari kompaksi. (Pelajaran P9: instruksi prompt bisa diabaikan; struktur
  tidak.) — Arize; Synopticon; pi examples: `confirm-destructive.ts`,
  `dirty-repo-guard.ts` sebagai pola enforcement.
- **R-EL-14 Mode non-interaktif.** Untuk pipeline tanpa human: reverse
  prompting tidak berlaku → gunakan **preference profiles** / file konfigurasi
  (ekuivalen non-interaktif; profil tersimpan dari sesi sebelumnya). —
  SDEpedia (caveat eksplisit).
- **R-EL-15 Adaptif terhadap kekuatan model.** Model kuat (GPT-4o-mini+) butuh
  interview lebih pendek/ringan (gap elicitation mengecil); model lemah
  benefited lebih besar dari elicitation eksplisit → harness boleh menyesuaikan
  depth (Quick/Standard/Deep; user eksplisit menang; ragu → Standard). —
  ICLR 2025 (gap mengecil di model kuat); oh-no-harness depth modes; SAGE
  (3B+struktur > 7B-tanpa-struktur).

### L1 — Grounding (anti-factual-hallucination)

- **R-GR-01 Klaim ber-ofsiling.** Setiap klaim faktual tentang kode/data/
  eksternal wajib menyertakan sumber: `file:line`, output perintah, atau
  sitasi retrieval. Klaim tanpa sumber → harness menandai sebagai *unverified*.
  — Survey grounding (arXiv 2309.16459: augmentasi mengurangi hallucination
  tapi TIDAK menjamin faktualitas → perlu verifikasi aktif).
- **R-GR-02 Larangan mengisi argumen yang hilang.** Saat parameter tool tidak
  dapat ditentukan (tidak ada di konteks, tidak dari repo, tidak dari user) →
  jalur ASK atau `<UNK>`; DILARANG generate nilai plausibel. — AwN EMNLP 2025
  (tema inti: next-token prediction → argumen karangan); SAGE (`<UNK>` token,
  "don't overuse, assume defaults where needed").
- **R-GR-03 Verifikasi bertool.** Sebelum klaim "selesai/benar": jalankan
  sensor (test, linter, type-check, reproduce) — self-correction interaktif
  dengan tool terbukti meningkatkan faktualitas (CRITIC ICLR 2024), verifikasi
  parameter tool via self-questioning kontrasif (ToolVerifier), verifikasi
  diprogram (ProgCo ACL 2025). — NOTES §5.
- **R-GR-04 Konflik sumber → tampilkan.** Bila bukti saling konflik (retrieval
  conflict, konteks konflik), harness wajib memunculkan konflik dan bertanya/
  memilih dengan alasan — bukan jawaban rata-rata. — arXiv 2309.16459;
  arXiv 2510.24476 (context conflict, middle curse).
- **R-GR-05 Ketidakpastian first-class.** Skor/keyakinan eksplisit untuk
  setiap keputusan besar; di bawah ambang τ → riset ulang atau tanya, bukan
  tebak. — SAGE (viability π, τ); P11.
- **R-GR-06 Hati-hati tool berlebihan.** Pada chain sederhana, tool bisa
  MENURUNKAN performa; grounding harus proporsional dengan kompleksitas
  klaim. — arXiv 2410.19385 (Barkley & van der Merwe).

### L2 — Infrastruktur eksekusi (sedia di pi; kriteria = seleksi komponen)

- **R-EX-01** Agent loop eksplisit: penalaran → aksi → observasi, dengan
  jejak auditable (session tree/JSONL seperti pi). — arXiv 2606.10106 (i).
- **R-EX-02** Toolset fokus (~10 tool) + filesystem/git sebagai state
  persisten; tanpa tool tumpang tindih. — Osmani; P7.
- **R-EX-03** Manajemen konteks anti-rot: kompaksi (dengan offload output
  besar ke filesystem), progressive disclosure untuk skills, full-context
  reset + hand-off terstruktur untuk tugas sangat panjang. — Osmani/Anthropic.
- **R-EX-04** Kontrol runtime: batas biaya/iterasi, konfirmasi aksi destruktif,
  trust-gating resources proyek, sandbox opsional tapi tidak dianggap boundary
  keamanan (pelajaran Pi: documented-absence > sandbox palsu). — arXiv
  2606.10106 (iv); arXiv 2609.00006 §10.8.

### L3 — Verification loop (sensor)

- **R-VE-01** "Selesai" didefinisikan oleh **acceptance criteria dari kontrak
  L0** (bukan selera agent), dan diverifikasi sensor sebelum klaim selesai.
  — Böckeler (behaviour harness: correctness di luar remit sensor bila apa
  yang user inginkan tak pernah dispesifikasi → L0 menutup gap ini).
- **R-VE-02** Setiap sensor: *computational* (test/lint/type — cepat,
  deterministik) atau *inferential* (LLM-as-judge — semantik); pesan error
  computational ditulis agar mengandung instruksi koreksi ("positive prompt
  injection"). — Böckeler.
- **R-VE-03** Kualitas ke kiri: sensor cepat pre-commit; sensor mahal
  (mutasi, review luas) post-integration; ada sensor drift kontinu di luar
  lifecycle perubahan. — Böckeler; OpenAI harness write-up.
- **R-VE-04** Verifikasi independen: maker ≠ reviewer (delegate/review gate
  terpisah), especially untuk klaim completion. — pola swarm/reviewer.

### L4 — Memory & continuity

- **R-ME-01 Ratchet.** Setiap kegagalan berulang → aturan permanen di file
  konteks (AGENTS.md, target <60 baris) + hook/sensor bila bisa; tiap baris
  traceable ke kegagalan spesifik. — Osmani; P5.
- **R-ME-02 Spec elicitation jadi artefak.** Kontrak L0 disimpan (file spec +
  entri session); sesi berikutnya membacanya, bukan merekonstruksi dari chat.
  — oh-no-harness (Direction Contract dicopy tanpa reconstruct history).
- **R-ME-03 Preference profiles menumpuk.** Jawaban user yang berulang
  (gaya, stack, konvensi) diprofilkan → pertanyaan berikutnya lebih sedikit
  (ekuivalen non-interaktif dari shared context). — SDEpedia; chancery.dev
  (adaptive layer).
- **R-ME-04 Skills progressive disclosure.** Pengetahuan domain dimuat on-demand,
  bukan sejak awal (hemat konteks). — Osmani; pi skills.

### L5 — Harness Meta-Awareness (model memahami harness-nya sendiri)

Premis: "A model judges a harness by what it is told about it" (ADK-Rust). Model
tidak otomatis memahami runtime-nya; kegagalan terdokumentasi: identity confusion
(Hermes #24154), recognition–execution gap (2612.09551), governance decay oleh
kompaksi (2606.22528), tool misunderstanding lewat deskripsi (2602.14878;
2610.14334; EMNLP 2025), miscalibration kapabilitas (KAPRO 2606.20661; Mirror
2604.19809), harness-complexity paradox (2605.26731).

- **R-HM-01 Self-description ter-generate.** Harness mendeskripsikan dirinya ke
  model lewat blok yang **di-generate dari harness yang benar-benar berjalan**
  (bukan prosa tulis tangan): kelas panggilan per mode, perintah yang tersedia,
  dan **apa yang dicakup tiap mekanisme safety & apa yang tidak** ("promise only
  what these cover" — mis. rewind mengembalikan plan tapi TIDAK mengembalikan
  file). Batas ukuran (≤~6 KiB) dengan cut-order terdefinisi; byte stabil
  (sorted, tanpa timestamp/session data) agar tetap di cached prefix; detail
  on-demand lewat tool help/introspeksi. — ADK-Rust self-knowledge; Harn.
- **R-HM-02 Runtime identity anchor.** System prompt menyebut runtime mana yang
  dipakai model (nama, versi, **disambiguasi** dari hal bernama sama) agar model
  tidak menjawab pertanyaan identitas/kapabilitas dari training prior. Kriteria
  penerimaan: sesi baru bisa menjawab "harness apa yang saya jalankan, apa yang
  bisa/bisa-tidak dilakukan?" tanpa pencarian atau pengamatan. — Hermes #24154;
  Harn ("prose goes stale; models answer identity questions from their own
  training prior").
- **R-HM-03 Tool introspeksi untuk fakta dinamis.** Tool surface yang melaporkan
  fakta yang benar-benar resolved oleh runtime pada turn ini: model id, provider,
  context window, rilis harness, gate aktif, kebijakan kompaksi, capability
  matrix; plus **static boundaries** (tools, governance, recursion limit) dan
  **dynamic execution state** (fase selesai, tool gagal, token usage),
  re-serialized sebelum tiap LLM call. — Harn runtime-introspection; pe-runtime
  ExecutionAwareness; Hermes stretch `hermes_runtime_info()`.
- **R-HM-04 Deskripsi tool = kontrak dengan model.** Setiap deskripsi tool lulus
  uji "new hire": konteks implisit eksplisit (format query, istilah, relasi
  resource); nama parameter unambiguous (`user_id` bukan `user`); boundary
  conditions + kapan/cara invoke; return memakai ID semantik bukan UUID buram
  (mengurangi hallucination); pesan error actionable (mengandung instruksi
  koreksi); anotasi destruktif/open-world. Desain **schema** bagian dari
  seleksi (model prefer parameter top-level terpisah; deskripsi yang menjelaskan
  parameter meningkatkan seleksi). Perbaikan deskripsi dievaluasi secara
  empiris, bukan diasumsikan. — Anthropic tool-writing (Sonnet 3.5 SOTA SWE-bench
  Verified via refinement deskripsi); arXiv 2602.14878; 2610.14334; EMNLP 2025
  (fragilitas preferensi tool).
- **R-HM-05 Proximity + pinning + enforcement untuk aturan.** Policy yang wajib
  dipatuhi: (a) disajikan **tepat sebelum** aksi yang mengaturnya (violation
  32,8–38,1% saat jauh tapi visible → **1,7%** saat proximity); (b) di-**pin**
  lintas kompaksi (Constraint Pinning; violation 0% vs 30–59% Governance Decay;
  compaction-eviction attack defeats semua model); (c) di-backstop **enforcement
  struktural** (R-EL-13) untuk policy security-sensitive — recognition ≠
  execution (ada kasus agent mengakui policy lalu tetap melanggar). — arXiv
  2612.09551; 2606.22528; REDAgentBench.
- **R-HM-06 Verbosity tier/type-aware.** Self-description dan tingkat strictness
  harness disesuaikan **tipe model (chat vs reasoning) dan tier kapabilitas**, bukan
  hanya kekuatan: harness verbose menurunkan VTSR model chat 29–38 pp; strict
  harness justru terbaik untuk reasoning model (91,7%). Evaluasi per tier;
  ragu → minimal + on-demand. — arXiv 2605.26731; Arize.
- **R-HM-07 Progressive disclosure tool surface.** Bila toolset besar (≫10–20),
  muat core subset + tool discovery/search untuk sisanya; deskripsi dipotong
  bila shell sudah meng-cakup (Arize: >50% lebih pendek; grep/list di-cut).
  Model tidak bisa memakai yang tidak terlihat → discovery mechanism bagian dari
  comprehensibility. — arXiv 2609.00006 (ToolSearchTool, 43 tool); Osmani P7.
- **R-HM-08 Kejujuran batas kapabilitas + kalibrasi.** Harness membuat batas
  kapabilitas model eksplisit (apa terverifikasi vs belum; kapan bertanya; kapan
  menolak) dan mengukur kalibrasi (confidence–action alignment; tahu kapan butuh
  resource eksternal vs pengetahuan internal). UNKNOWN tetap first-class (P11). —
  KAPRO arXiv 2606.20661; Mirror arXiv 2604.19809; arXiv 2511.13240; SAGE τ.

---

## 5. Kriteria Non-Fungsional

- **R-NF-01 Latensi elicitation:** analisis asumsi ≤ ~400 token / ~3 detik;
  total waktu user menjawab ≤ 60 detik (30–60 dtk; 50–100 kata input).
  — SDEpedia.
- **R-NF-02 Biaya:** elicitation harus lebih murah dari 1 siklus rework
  (rework = 2.000–5.000 token + 10–30 menit); guard token/iterasi per sesi.
  — SDEpedia; Synopticon (harness murah tetap efektif).
- **R-NF-03 UX:** satu pertanyaan per ronde; pertanyaan bisa dijawab satu
  kalimat; user merasa didengar (pertanyaan menunjukkan agent paham opsi).
  — SDEpedia.
- **R-NF-04 Model-agnostic:** desain tidak bergantung satu vendor/model;
  verifikasi empiris di ≥2 tier model (pelajaran SAGE: sinyal > skala).
  — SAGE ACL 2026.
- **R-NF-05 Auditability:** setiap keputusan (asumsi, jawaban user, konfirmasi)
  tersimpan di log yang bisa diaudit; snapshot persist di tiap perubahan fase/
  jawaban material. — oh-no-harness; arXiv 2606.10106 (auditable).
- **R-NF-06 Keamanan artefak:** secret/token/PII di-redact ke placeholder
  berlabel sebelum spec/notes ditulis. — oh-no-harness I11.

---

## 6. Arsitektur Referensi (aliran kerja)

```
Request user
   │
   ▼
[ROUTE] concrete? ──ya──► eksekusi langsung (L2) ──► sensor (L3) ──► selesai
   │ tidak
   ▼
[CONTEXT] brownfield-first: kumpulkan fakta repo dgn tool (subagent explore
   │        terpisah dari thread utama)
   ▼
[INTERVIEW] loop: ledger 7 dimensi → dimensi terlemah → routing source-of-truth
   │        → 1 pertanyaan (either/or bila bisa) → capture → persist
   │        (guard ritme, persona check per milestone, fast-close saat lelah)
   ▼
[CLOSURE] Spec Closure Gate: tidak ada skor 4–5 tersisa; goal restatement 1
   │        kalimat; kontrak (Direction Contract + AC IDs + non-goals +
   │        "do-not-silently-change") ditulis ke file spec
   ▼
[APPROVAL] Fase 1 review spec → Fase 2 user pilih langkah (HARD-GATE)
   │
   ▼
[EKSEKUSI] L2 loop + L1 grounding (sumber per klaim; larangan argumen karangan)
   │
   ▼
[SELESAI] hanya jika L3 sensor lulus AC kontrak ──► L4 ratchet/profile update
```

---

## 7. Metrik Keberhasilan & Cara Evaluasi

Harness dikatakan "mengeluarkan kemampuan maksimal" bila, pada **model yang
sama**, ia mengungguli harness pembanding pada:

**Metrik elicitation** (adaptasi AwN + SAGE):
- M1 *Re* — jumlah pertanyaan tak relevan/redundan (target: serendah AwN,
  mis. <1 per tugas; baseline CoT 2,6–4,5).
- M2 *#Q* — jumlah pertanyaan per tugas (target ≤5 interaktif; Explicit-task
  ≈1).
- M3 *Coverage/TMR* — fraction tugas teratasi sesuai intent user (SAGE
  ClarifyBench: Ambiguous/Explicit/Infeasible).
- M4 *Rework cycles* — siklus koreksi pasca-first-attempt (target: <1;
  baseline 2,5 pada 5 asumsi implisit — SDEpedia).
- M5 *First-attempt accuracy* — akurasi percobaan pertama (proxy: pass@1 pada
  benchmark coding dengan spesifikasi ambigu).

**Metrik grounding:**
- M6 *Unsupported-claim rate* — fraksi klaim faktual tanpa sumber (target → 0).
- M7 *Arbitrary-argument rate* — fraksi argumen tool yang diisi tanpa dasar
  (target → 0; uji dengan instruksi ambigu ala NoisyToolBench).

**Metrik harness secara umum (metodologi Synopticon):**
- M8 A/B same-model/different-harness pada ≥3 benchmark; laporkan median Δ,
  bukan snapshot tunggal (noise run-to-run — OAgents arXiv 2506.15741).
- M9 Biaya per tugas vs Δ skor (harness bagus tidak harus mahal).

**Metrik meta-awareness (L5; adaptasi Hermes acceptance criteria + 2612.09551 + 2606.22528 + SimpleToolHalluBench):**
- M10 *Harness-comprehension probe* — model menjawab benar "harness apa saya? /
  panggilan mana yang memicu approval? / apakah X bisa di-undo? / gate apa aktif?"
  tanpa pencarian/tebakan, di sesi baru dengan config default. Target: 100%.
- M11 *Rule-adherence dengan rules visible* — executed-violation rate pada tugas
  dengan policy visible di konteks (baseline 32,8–38,1%; target → level
  enforcement struktural, cf. Chaperone 11→2 violation).
- M12 *Constraint survival pasca-kompaksi* — violation rate setelah kompaksi
  (baseline 30–59%; target 0% via pinning).
- M13 *Tool-hallucination/selection* — rate panggilan tool tanpa dasar pada
  kondisi no-tool / distractor-tool (ala SimpleToolHalluBench) + rate structural
  alignment bias (invoke tool tak relevan secara goal).

**Prosedur uji minimal:** 20–30 tugas nyata (coding + non-coding), setengah
spesifikasi lengkap setengah ambigu; jalankan harness kandidat vs baseline
(prompt-only tanpa gerbang struktural); ukur M1–M7; validasi dengan human
annotation pada sampel (pelajaran ToolEvaluator: auto-eval 90% akurat vs
manusia — auto-eval boleh, validasi sampel wajib).

---

## 8. Mapping ke pi (jalur implementasi)

pi v1.10.0 (MIT) sudah menyediakan L2–L4 sebagian besar; yang belum = gerbang
L0/L1 struktural.

| Kriteria | Komponen pi | Kerja yang dibutuhkan |
|---|---|---|
| R-EL-01..11 | Skill `interview` (adaptasi pola oh-no-harness: ledger, routing, closure gate, Direction Contract) | Tulis skill + template spec |
| R-EL-13 | Extension: tool-gate — blokir tool eksekusi sampai `spec.status=approved`; persist spec via `pi.appendEntry` (selamat dari kompaksi); `pi.registerCommand("/spec")` | Extension TypeScript (~200–400 baris; pelajari `examples/extensions/confirm-destructive.ts`, `dirty-repo-guard.ts`, `custom-compaction.ts`, `handoff.ts`) |
| R-EL-14 | Preference profiles → file konteks proyek (AGENTS.md) + memory | Konvensi file |
| R-GR-01..02 | Aturan sistem prompt + extension validator output (deteksi klaim tanpa sumber / argumen tool tanpa dasar) | Prompt rule + extension ringan |
| R-GR-03, L3 | Sensor: test/lint/type sebagai tool + hook verifikasi "done" | Konfigurasi repo per-proyek |
| R-ME-01 | Ratchet AGENTS.md (<60 baris) + hook | Praktik + hook |
| R-HM-01..03 | System prompt base pi sengaja minimal ("You are a coding assistant running inside pi...") — tidak ada blok self-description; docs/security.md ditulis untuk manusia, tidak dilihat model otomatis | Extension: blok `<harness>`-style KECIL yang di-generate dari config/tools aktif (≤6 KiB, stable bytes) + tool/command introspeksi (`/harness-info` atau `harness_info`); selaras P9 karena detail on-demand |
| R-HM-04 | Deskripsi tool pi + tool kustom | Audit deskripsi tool (new-hire test; parameter unambiguous; error actionable) + evaluasi empiris |
| R-HM-05 | pi.appendEntry (spec selamat dari kompaksi); kompaksi pi menyisipkan summary, original tetap di tree | Pin Direction Contract: simpan sebagai file + re-inject pointer/isi kunci sebelum aksi berisiko; gate struktural = R-EL-13 |
| R-HM-06 | — | Profil verbosity per tipe model (keputusan §10.5) |
| R-NF-05 | Session tree JSONL pi (auditability bawaan) | Tanpa kerja |
| R-EX-04 | pi: trust-gating bawaan; sandbox tidak ada (by design, terdokumentasi) | Terima + dokumentasikan |

**Roadmap:**
- **Fase 0 (konfigurasi, hari-1):** AGENTS.md ratchet + prompt template elicitation + template kontrak spec. Tidak butuh kode.
- **Fase 1 (skill):** skill `interview` + template spec + ledger.
- **Fase 2 (extension):** enforcement gate L0 (R-EL-13) + validator grounding (R-GR-01/02).
- **Fase 3 (evaluasi):** uji M1–M8 pada 20–30 tugas; iterasi.

---

## 9. Risiko & Trade-off

| Risiko | Mitigasi | Sumber |
|---|---|---|
| Over-questioning → user lelah/abandon | Budget 3–7; fast-close enumerated assumptions; kriteria berhenti EVPI−Cost | SDEpedia; SAGE; oh-no-harness |
| Generate pertanyaan buruk (distribusi bias) | Sampling solusi eksplisit + filter self-critic, JANGAN andalkan distribusi generatif langsung (EIG-logprobs gagal) | ICLR 2025 |
| RAG/tool tidak menjamin faktualitas; retrieval konflik | Verifikasi aktif (R-GR-03), tampilkan konflik (R-GR-04) | arXiv 2309.16459; 2510.24476 |
| Tool berlebihan menurunkan performa | Grounding proporsional kompleksitas (R-GR-06) | arXiv 2410.19385 |
| Interview menghambat pipeline otomatis | Mode non-interaktif: preference profiles (R-EL-14) | SDEpedia |
| Gerbang struktural terlalu kaku → user frustrasi | ROUTE phase: tugas concrete langsung jalan; Quick mode 1–2 ronde | oh-no-harness |
| Harness tumbuh tak koheren | Ratchet + review koherensi berkala (open problem Böckeler) | Böckeler |
| Evaluasi salah ukur (noise run-to-run) | Medians multi-run; human annotation sampel | OAgents; ToolEvaluator |
| Self-description verbose justru menurunkan performa model chat (harness-complexity paradox −29 s/d −38 pp) | Blok kecil + cut-order + tool help on-demand; evaluasi per tier/tipe model | ADK-Rust (6 KiB); arXiv 2605.26731 |
| Prosa self-description basi / model jawab identitas dari training prior | Generate dari harness running; tool introspeksi untuk fakta dinamis; identity anchor + disambiguasi | ADK-Rust; Harn; Hermes #24154 |
| Agent mengakui aturan lalu tetap melanggar (recognition–execution gap); aturan visible pun gagal 32,8–38,1% | Proximity (presentasikan sebelum aksi) + constraint pinning + enforcement struktural (R-EL-13) | arXiv 2612.09551; 2606.22528 |
| Memperkuat reasoning tanpa perbaikan struktur justru amplifikasi tool hallucination | Perbaiki kualitas deskripsi tool + gate struktural; jangan andalkan reasoning saja | arXiv 2510.22977 (Reasoning Trap, ACL 2026) |

---

## 10. Keputusan yang Ditunda (butuh user)

1. **Path build:** (a) prototype Fase 0–2 di pi sekarang; (b) iterasi spec ini
   dulu (mis. workshop kriteria); (c) cukup sebagai dokumen referensi.
2. **Depth default:** Standard (rekomendasi riset) vs Quick untuk project
   kecil.
3. **Cakupan L0:** hanya coding task, atau semua jenis tugas (riset, menulis,
   data pipeline)? Template pertanyaan berbeda per jenis (SDEpedia).
4. **Preference profiles:** mulai dari nol atau impor dari kebiasaan existing?
5. **Profil comprehensibility (baru, v1.1):** seberapa banyak self-description
   yang diekspos per tipe model — minimalis ala pi (hanya tool descriptions +
   docs) vs blok eksplisit ala ADK-Rust (`<harness>` block + harness_help)?
   Riset menunjukkan jawabannya **type-aware**: chat model sensitif terhadap
   verbosity (2605.26731), reasoning model justru diuntungkan strict harness.

---

## 11. Referensi Utama

Riset (semuanya terdistilasi di `NOTES.md` dengan angka & kutipan):
1. Synopticon Research — *Harness Effect* (Mei 2026). synopticonresearch.com/articles/harness-effect/
2. arXiv 2606.10106 — *What Makes a Harness a Harness?* (4 elemen konstitutif)
3. arXiv 2609.00006 — studi 11 sistem harness (termasuk Pi §10.8)
4. Addy Osmani — *Agent Harness Engineering* (Apr 2026)
5. Böckeler — *Harness engineering for coding agent users* (martinfowler.com, Apr 2026)
6. Arize — *Evolution of coding agent harness internals* (Des 2026)
7. Kobalczyk et al. — *Active Task Disambiguation with LLMs*, ICLR 2025 (arXiv 2502.04485)
8. Suri et al. — *Structured Uncertainty guided Clarification* (SAGE-Agent), ACL 2026 Findings
9. Wang et al. — *Learning to Ask: When LLM Agents Meet Unclear Instruction*, EMNLP 2025 (arXiv 2409.00557; NoisyToolBench, AwN, ToolEvaluator)
10. SDEpedia — *Reverse prompting* pattern guide (Apr 2026)
11. chancery.dev — *Agent-led elicitation*
12. oh-no-harness — skill `interview` (github.com/jcwleo/oh-no-harness)
13. Grounding: arXiv 2309.16459 (survey), 2510.24476 (capability survey), 2601.19927 (attribution), MDPI Math 13(5):856 (RAG hallucination), CRITIC ICLR 2024, ToolVerifier (arXiv 2402.14158), ProgCo ACL 2025, arXiv 2410.19385 (caveat tool)
14. OAgents — arXiv 2506.15741 (noise run-to-run); HAL — arXiv 2510.11977 (scaffold→biaya)
15. ADK-Rust — *What the harness knows about itself* (adk-rust.com/en/docs/harness/self-knowledge): blok `<harness>` generated, standing-rules digest, tool `harness_help`, batas 6 KiB, cut-order, safety-coverage
16. NousResearch/hermes-agent issue #24154 — *Agent has no self-knowledge of its own runtime* (identity confusion; fix: runtime identity block + bundled skill + introspection tool)
17. Harizam et al. — *I Told You Not To: Coding Agents Break Owner Rules They Can Still See* (arXiv 2612.09551): 1.138 runs; violation 32,8–38,1% saat visible, 1,7% saat proximity, 49,4/84,4% pasca 1/2 kompaksi; Chaperone; REDAgentBench recognition–execution gap
18. Chen — *Governance Decay* (arXiv 2606.22528): ConstraintRot 1.323 episodes; violation 0%→30% (59% model tertentu); compaction-eviction attack; Constraint Pinning → 0%
19. Cho et al. — *It's Not the Capability: Harness Sensitivity Is Non-Monotone Across LLM Agent Tiers* (arXiv 2605.26731): 432 runs; chat model −29 s/d −38 pp saat verbose; reasoning model strict-best 91,7%; HEAT-24
20. Anthropic — *Writing effective tools for agents* (Sep 2025): tool = kontrak agent; new-hire test; schema > name; semantic IDs; actionable errors; 25k token cap; refinement deskripsi → SOTA SWE-bench Verified
21. Deskripsi tool MCP: arXiv 2602.14878 (*MCP Tool Descriptions Are Smelly*); arXiv 2610.14334 (367.174 tool; intervensi metadata terkendali); EMNLP 2025 (*Tool Preferences in Agentic LLMs are Unreliable*); ACL 2026 (*Do LLMs Know Tool Irrelevance?* — structural alignment bias); ICML 2025 (*Reducing Tool Hallucination via Reliability Alignment*)
22. Yin et al. — *The Reasoning Trap* (arXiv 2510.22977, ACL 2026 Main): reasoning enhancement amplifikasi tool hallucination; reliability-capability trade-off; SimpleToolHalluBench
23. Self-knowledge/kalibrasi: KAPRO (arXiv 2606.20661), Mirror (arXiv 2604.19809), *Knowing What You Know Is Not Enough* (arXiv 2511.13240), *Line of Duty* (ACL TrustNLP 2025), *Do LLMs Know What They Are Capable Of* (ICLR 2026)
24. Runtime introspection: Harn (harnlang.com/stdlib/runtime-introspection.html); pe-runtime `ExecutionAwareness` (docs.rs); evo-agent (CL-style introspection); cli-agent (--help tree introspection)
