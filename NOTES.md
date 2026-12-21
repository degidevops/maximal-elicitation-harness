# Research Notes — Harness Maximum-Elicitation (distilled 2026-12-21)

Purpose: backbone for the requirements spec of a harness that lets a model/agent output its full potential, with a reverse-prompting (elicitation) layer to prevent hallucination. User chose "dalami dulu risetnya" (m00046) = option (b): research deep-dive → spec document → (later, undecided) prototype on pi.

## 1. Harness effect (why harness matters) — Synopticon Research, May 2026
Source: https://synopticonresearch.com/articles/harness-effect/ (fetched, responseId mxwp9nii2bn97p urlIndex 1)
- 64 same-model/different-harness pairs across 9 agentic benchmarks (public leaderboards).
- Median |Δ| 15.6 pp; mean 18.6 pp; p90 37.3 pp; max 48 pp. 70% of pairs ≥10 pp; 39% ≥20 pp.
- CORE-Bench Hard Claude Opus 4.5: 42.2% (CORE-Agent) vs 77.8% (Claude Code) = +35.6 pp. Sonnet 4.5: 37.8→62.2 (+24.4). Sonnet 4: 28.9→46.7 (+17.8).
- Anchor: o4-mini Low on SWE-bench Verified Mini: 6% (HAL Generalist) → 54% (SWE-Agent) = +48 pp.
- Harness layer accounts for 30–50% of score where comparison is possible (non-converged design space).
- Gap widens over time: OLS slope +2.6 pp per base-model release year.
- Cost not correlated: cheap pairs ($1–10/task) cluster 5–25 pp; expensive pairs span 0–50 pp.
- Per-benchmark median Δ: SWE-bench Verified Mini 31.0, GAIA 27.3, TAU-bench Airline 20.0, CORE-Bench Hard 15.6, SWE-bench Lite 12.0, ScienceAgentBench 11.8, SWE-bench Multimodal 10.9, SWE-bench Verified 10.0, Online Mind2Web 8.0.
- 34 of 36 same-model pairs: specialized scaffold > generic agent.
- Run-to-run noise caveat (OAgents ICML 2025, arXiv 2506.15741): single snapshots; medians more reliable than rows.

## 2. Constitutive definition of harness — arXiv 2606.10106 (Macedo, June 2026)
Source: https://arxiv.org/pdf/2606.10106v1 (fetched; also saved /data/data/com.termux/files/usr/tmp/pi-web-pdf/what-makes-a-harness-a-harness-necessary-and-sufficient-conditions-for-an-agent-harness.md)
- Harness = runtime engineering layer wrapping one or more LLMs; a system IS an agent harness iff it instantiates at runtime 4 elements:
  (i) agent loop interleaving reasoning, action, observation;
  (ii) tool interface (perceive & alter environment);
  (iii) context management (what enters/leaves the model window);
  (iv) control mechanisms (limits, verification, deterministic actions → trustworthy, auditable, contained).
- Distinguishes harness from: agent framework, SDK, IDE plugin, eval harness, orchestrator. Key clause: control acts AT RUNTIME (vs eval harness acting afterward).
- Related: "The Model–Harness Configuration as the Unit of Agentic Capability" (https://www.euraika-labs.net/research/model-harness-configuration.pdf).

## 3. Design-practice criteria (what a max-elicitation harness needs)
### Addy Osmani — Agent Harness Engineering (Apr 2026)
Source: https://addyosmani.com/blog/agent-harness-engineering/ (fetched, responseId mxwp8m5bwig9ns urlIndex 2)
- "A decent model with a great harness beats a great model with a bad harness." The gap between what models can do and what you see them doing is largely a harness gap.
- Models trained against their own harness; moving to a harness with better tools/tighter prompt/sharper back-pressure "unlocks capability the original harness was leaving on the floor."
- Ratchet: every mistake becomes a permanent rule (AGENTS.md line + pre-commit hook). Every line traceable to a specific past failure.
- Behavior→component mapping: durable work↔filesystem+git; write/execute code↔bash; safe execution↔sandbox; remembering↔memory files (AGENTS.md)/web search/MCP; long contexts↔compaction+tool offloading+skills; long-horizon↔Ralph loops+planning+verification.
- "If you can't name the behaviour a component exists to deliver, it probably shouldn't be there."
- Context rot fixes: compaction; tool-call offloading (head/tail kept, full output to filesystem); skills with progressive disclosure; full context resets with structured hand-off file for very long jobs (Anthropic: compaction alone insufficient).
- 10 focused tools > 50 overlapping (tool descriptions stamped into every request). HumanLayer AGENTS.md < 60 lines. MCP servers = trusted text in prompt (injection risk).
- Harnesses don't shrink as models improve, they move (Opus 4.6 killed context-anxiety scaffolding; new failure modes need new scaffolding).
- HaaS (Harness-as-a-Service): default path = pick harness framework, configure 4 pillars (system prompt, tools, context, subagents), invest in domain-specific prompt/tool design.

### Birgitta Böckeler — Harness engineering for coding agent users (martinfowler.com, Apr 2026)
Source: https://martinfowler.com/articles/harness-engineering.html (fetched, responseId mxwp9nii2bn97p urlIndex 0)
- Two control families: GUIDES (feedforward, steer before acting) + SENSORS (feedback, observe after, enable self-correction). Feedback-only → repeats mistakes; feedforward-only → never learns if rules worked.
- Each is Computational (deterministic: tests, linters, type checkers; ms–s, reliable) or Inferential (AI review, LLM-as-judge; slower, non-deterministic, semantic judgment).
- Sensors most powerful when signals optimized for LLM consumption (e.g., linter messages containing self-correction instructions — "positive prompt injection").
- Steering loop: human iterates harness; recurring issue → improve feedforward+feedback controls.
- Keep quality left: fast sensors pre-commit; expensive (mutation testing, broad review) post-integration. Continuous drift sensors outside change lifecycle.
- Regulation categories: maintainability harness, architecture fitness harness (fitness functions), behaviour harness (hardest; correctness outside sensors' remit if human never specified what they wanted ← ties to elicitation!).
- Harnessability: typed languages/codebase structure determine which sensors are even possible. Legacy = harness most needed where hardest to build.
- Goal: not eliminate human input, direct it where most important.
- Open problems: harness coherence as it grows; sensor coverage/quality evaluation (like code coverage for tests).
- Related industry: OpenAI harness write-up (custom linters, structural tests, "garbage collection" drift scans); Stripe minions (pre-push hooks, shift feedback left, blueprints).

### Arize — Evolution of coding agent harness internals (Dec 2026)
Source: https://arize.com/blog/the-evolution-of-the-internals-of-coding-agent-harnesses/
- Trend: trust the model; system prompts shrinking (OpenCode, Codex, Mistral Vibe, tiny prompt in Freehand); minimal guidance works.

### 11-system source-code study — arXiv 2609.00006 (July 2026)
Source: https://arxiv.org/html/2609.00006 (fetched, responseId mxwp8m5bwig9ns urlIndex 1; too big to grep effectively via findText)
- Corpus: Claude Code, Codex CLI, Gemini CLI, Mistral Vibe, OpenHands, Aider, Mini-SWE-Agent, Hermes (Nous), Pi, OpenCode, OpenClaw + Omnigent (Databricks, meta-harness).
- 7 canonical subsystems: loop, tools, context management, safety controls, orchestration, extension surfaces, memory. 13 cross-cutting observations, 29 recurring patterns (agent-maintained memory pipelines, verify-on-stop guards, lineage compaction, session-tree version control).
- Pi (§10.8): only system documenting ABSENCE of safety infra as design principle (partial in-process sandbox "would be easy to misunderstand as a security boundary"; prompt injection via context files declared unprotectable; built-in tools run unconditionally with user permissions). Only built-in gate = project trust (repo-controlled config loads only from trusted projects).

### Scaffold/harness-effect academic papers
- arXiv 2607.22585 "The Scaffold Effect in Coding Agents": harness choice = hidden variable in evaluation (Qwen3.6 Plus, MiniMax M2.5 × Goose/OpenCode/OpenHands-SDK).
- arXiv 2606.08529 "Scaffold Effects on GAIA": elicitation gap under controlled conditions (ReAct vs Planner-Actor-Rater vs planner-then-executor; Claude Opus 4.7/Sonnet 4.6/Haiku 4.5, Gemini 3.1 Pro, GPT-5.5).
- arXiv 2611.21407 "Harness Leverage Across Model Size": 5 local harnesses 0.75B–4.7B + 35.5B anchor; completion-controlling harness highest mean.
- HAL (arXiv 2510.11977): scaffold choice → 9× cost difference at 2 pp accuracy difference (SeeAct $171 vs Browser-Use $1,577 on Online Mind2Web); model-scaffold interactions complex (Claude↔BrowserUse, OpenAI↔other).

## 4. Reverse prompting / elicitation research (Layer 0 core)
### ICLR 2025 — Active Task Disambiguation with LLMs (Kobalczyk et al., Cambridge; arXiv 2502.04485)
Source PDF: https://proceedings.iclr.cc/paper_files/paper/2025/file/5e07476b6bd2497e1fbd11b8f0b2de3c-Paper-Conference.pdf (saved /data/data/com.termux/files/usr/tmp/pi-web-pdf/5e07476b6bd2497e1fbd11b8f0b2de3c-paper-conference.md)
- Formalism: problem S = (R requirements, C context); ground-truth solution set H*; task AMBIGUOUS iff H = {h : h ⊢ R} ⊃ H*. Ambiguity ≠ model uncertainty (hallucination/limits also inflate uncertainty).
- Two strategies: preference optimization (RLHF/DPO — fails when individual user intent ≠ population average) vs iterative task elicitation (interactive dialogue; chosen approach; "personalized alignment without fine-tuning").
- Bayesian Experimental Design (BED): EIG(q) maximized when question partitions H into equally-sized subsets (Corollary 1: binary question → split H in half). max EIG ∝ log(|H|/n) for n-answer questions; small answer-set + balanced partition = best info-gain/user-load balance.
- Method (Algorithm): per iteration t: (1) sample N candidate solutions {h_i} ~ p_φh(·|S_t); (2) sample M candidate questions; (3) pseudo-answers a_ij; (4) utility U(q) = EIG(q) − c(q); (5) ask q* = argmax U; (6) S_{t+1} = S_t ∪ (q*, a*).
- Key insight: shifts load from implicit meta-cognitive reasoning about questions (LLMs weak at this) to explicit reasoning over sampled SOLUTIONS (LLMs strong at this) — "bootstraps question-generating skills using solution-generating skill."
- Results 20-questions game (GPT-3.5/GPT-4o-mini/Llama3-70B, 10 rounds, 15 animals): EIG-uniform > implicit-ToT > implicit (confirms H1). EIG-logprobs ≪ EIG-uniform (generative distribution biased, not uniform over H). Gap smaller for stronger model (GPT-4o-mini).
- Practical findings: diversifying statement ("diverse and representative set") improves sample diversity (MI 0.60 vs 0.58 at N=30); self-critic filtering of solutions against requirements crucial as requirements grow (hallucination ↑ with |R|); N=20 samples good proxy for 500-animal ground truth.
- Code-gen experiment (HumanEval 48 tasks / APPS 47 tasks, filtered non-trivial): questions = generated test assertions (binary) or sample inputs w/ oracle outputs (open); EIG estimation grounded by executing candidate programs in sandboxed Python = near-noiseless.
- Results (accuracy %): GPT-3.5 HumanEval t=0→4: base 44.1→70.8, EIG(B) 44.6→85.6, base(O) 47.1→70.7→(O)84.5, EIG(O) 47.0→85.0. GPT-4o-mini: base 71.0→79.6, EIG(B) →81.5, EIG(O) →83.8. Llama3-8B: base 34.8→53.0, EIG(B) →65.8, EIG(O) →75.5. Open questions > binary. Eliciting helps even when S₀ not objectively ambiguous.

### ACL 2026 Findings — Structured Uncertainty guided Clarification (SAGE-Agent; Suri, Mathur, Lipka, Dernoncourt, Rossi, Manocha — UMD + Adobe; pages 40811–40838)
Source PDF: https://aclanthology.org/2026.findings-acl.2028.pdf (saved /data/data/com.termux/files/usr/tmp/pi-web-pdf/2026findings-acl2028.md)
- Problem: existing clarification = unstructured prompting, no principled criteria for WHICH question and WHEN to stop.
- Core: structured uncertainty over tool PARAMETER DOMAINS; separates specification uncertainty (what user wants) from model uncertainty (what LLM predicts). POMDP w/ Bayesian Value of Information.
- Viability score π_i(t) = ∏_j p(θ_i,j) per candidate tool call; p(θ)=1 if specified, 1/|D| if finite domain empty, ε≈1e-4 if infinite domain.
- Question score: Score(q) = EVPI(q, B(t)) − Cost(q,t); Cost = λ·Σ redundancy over previously-queried aspects (λ=0.5). EVPI = E_r[max_i π_i(t|q,r)] − max_i π_i(t). Properties: non-negative, submodular (diminishing returns), converges to 0.
- Stopping criterion: max_q Score(q) < α·max_i π_i(t) (α=0.1) → execute best candidate instead of asking. Finite termination proven (Theorem 1).
- Uncertainty threshold τ: if U(t) ≤ τ → act immediately (don't over-ask).
- Belief update = domain constraint propagation: D_{i,j}(t+1) = D_{i,j}(t) ∩ C(r) — handles explicit constraints, schema dependencies, negative constraints ("not business class").
- Error recovery: failed high-confidence candidate → diagnostic questions f_error(·) (retry_with_changes / different_tool / need_clarification).
- Action taxonomy: <TOOLCALL> / <ASK> / <REFUSE> / <DIRECTLY>; <UNK> token for undeterminable arguments ("don't overuse, assume defaults where needed").
- ClarifyBench: first multi-turn dynamic tool-calling disambiguation benchmark; splits Ambiguous / Explicit / Infeasible (Infeasible built by corrupting ground-truth tool calls: invalid filenames, path traversal, non-existent files, out-of-range values, invalid enums...). User simulator validated: 98.8% of 600 sampled responses consistent+in-scope.
- Results (GPT-4o, Coverage/TMR/PMR/#Q): Ambiguous — SAGE 59.73/86.02/71.79/1.39 vs Domain-aware ReAct 55.70/79.83/68.04/2.56 vs ProCOT 54.27/.../2.07 vs ActiveTaskDisambig 45.60/.../3.42 vs ReAct+ask_question 42.88/.../2.68. Question reductions vs baselines: 45.7%, 48.1%, 59.4%. Explicit: SAGE 71.67 coverage, 1.08 #Q (−48.6 to −63.3%). Infeasible: SAGE 67.33 coverage best.
- Qwen2.5-14B: consistent relative gains (Ambiguous coverage 54.56 vs 52.45 ProCOT; #Q 1.41 vs 2.07) → model-agnostic.
- Efficiency: SAGE 22K tokens, 54% fewer LLM calls than Active Task Disambiguation (24K tokens, 40 calls — entropy over |questions|×|solutions| matrices); baselines 14–18K tokens but worse.
- Single-turn When2Call (BFCLv2): ReAct high ToolCall recall 0.79 but Decline F1 0.58 (tool-calling bias); ActiveTaskDisambig high Ask recall 0.74–0.78 but precision 0.45–0.35 (over-questioning); SAGE best balance: ToolCall precision 0.80, Decline F1 0.78.
- Training: uncertainty-weighted GRPO (Cert(a_t) weights classification reward; Cert = max π for tool calls, 1−max π for ASK): When2Call accuracy 36.5%→65.2% (Qwen2.5-3B), 36.7%→62.9% (7B), +28.7pp over standard GRPO. 3B+uncertainty-weighted (65.2%) > 7B+standard (45.1%) → signal quality > scale. LoRA rank 64, lr 5e-6, 1 epoch, Unsloth.
- λ ablation: λ 0→0.5 reduces #Q 18–27% with <3% metric deviation (penalized questions were redundant). ε robust ≤1e-2 (96–97% decisions stable).
- Limitation: assumes access to tool descriptions/schemas augmentable with domain info.
- Related work pointers (from its refs): Zhang & Choi 2023 "Clarify when necessary" (arXiv 2311.09469); Ask-before-plan (EMNLP 2024); Zhang et al. 2025 "Modeling future conversation turns to teach LLMs to ask clarifying questions" (arXiv 2410.13788); Vijayvargiya et al. 2025 "Interactive agents to overcome ambiguity in SE"; CollabLLM (arXiv 2502.00640); Rao & Daumé 2018 EVPI ranking (arXiv 1805.04655); Oh et al. 2026 "Uncertainty quantification in LLM agents" survey (arXiv 2602.05073).

### EMNLP 2025 — Learning to Ask (Wang, Shi, Ling et al.; arXiv 2409.00557)
Source: https://arxiv.org/html/2409.00557v3 (fetched, responseId mxwtmkw3p8ew2o urlIndex 0 — only partially extracted so far)
- NoisyToolBench: tool-use benchmark from real-world imperfect user instructions.
- Key finding: due to next-token prediction objective, LLM agents tend to arbitrarily generate missed arguments → hallucinations and risks (API args "can hardly tolerate ambiguity").
- Proposes AwN framework (Ask-when-Necessary) — prompts LLM agents to ask users questions whenever they encounter obstacles due to unclear instructions; significantly outperforms baselines (CoT, DFSDT/ToolLLM) on 6 LLMs × 2 tool-use frameworks, both accuracy AND efficiency (fewer irrelevant questions, fewer steps).
- ToolEvaluator (automated user-proxy + judge): semantic similarity (sentence-transformer) between asked & expected question above threshold → replies predefined answer; else "Sorry, I cannot provide additional information about this." GPT-4o judge for API-call correctness (A2) & final answer (A3). 5 metrics: A1 right question, A2 correct API calls, A3 correct final answer, Re redundant/irrelevant questions, Steps total actions. Validated vs human annotation: 90% accuracy (50 cases).
- Efficiency example (Re, irrelevant questions): gpt-3.5 CoT 4.46/4.02/3.90/2.10 vs +AwN 0.66/1.1/0.76/—; claude-3.5 CoT 2.64/3.40/3.04/1.90 vs +AwN 0.18/0.33/0.36.
- Related: Star-Gate (arXiv 2403.19154) trains clarifying questions via multi-round PPO.
- Error taxonomy: 4 categories of unclear-instruction failure from real-world instructions (NoisyToolBench).

### Practitioner patterns
- chancery.dev "Agent-led elicitation" (https://chancery.dev/kb/concepts/agent-led-elicitation/): inverts who holds the specification. Two shapes: (1) one-shot blind-spot pass ("name what you do not know you do not know"); (2) iterative one-question-at-a-time interview with prioritisation rule — questions whose answers would most change the architecture first. Human must declare expertise/starting point (novice vs expert questions barely overlap). Cost profile: "questions are cheap now, same discoveries arrive expensively later as rework." Mechanism = coverage asymmetry (model has seen more of the domain). Source cited: claude.com field guide "finding your unknowns".
- SDEpedia reverse prompting (https://sdepedia.com/ai/patterns/foundations/reverse-prompting, 68-min easy guide): 5 question categories cover full decision space: scope (~40% of rework cycles — ask first), style/taste (2nd; unlearnable from docs/code), technical constraints (dealbreakers), content strategy (biggest time waste: 60% of tokens on copy later deleted), success criteria (most underused; negative framing "What would make you reject this on first look?" surfaces dealbreakers).
- p^n math: each implicit decision p=0.6 correct → 5 decisions = 7.8% all-correct; expected rework cycles: 2→0.6, 3→1.2, 5→2.5, 7→3.8, 10→5+. Information view: 5 binary assumptions = 32 interpretations; each answered question halves space; 5 questions → 1. 5–7 questions disambiguate 32–128 interpretations; 10+ questions ⇒ task must be split into sub-tasks.
- Sweet spot: <3 questions insufficient; >7 triggers "form abandonment" (low-quality/default answers); 5 questions = 30–60s user time; 50–100 words input disambiguates 5000+ words output. Analysis step costs 200–400 tokens / 2–3s vs 2000–5000 tokens per rework cycle.
- Analysis decomposition: stated requirements / implicit assumptions / decision points / taste-dependent choices / success criteria (often unstated = critical gap). Identify 5–12 implicit assumptions → filter to 5–7 highest-impact.
- Question quality: either/or heuristic ("React, Vue, or plain HTML?" > "What framework?"); visual anchors > abstract descriptions; negative framing surfaces dealbreakers; questions answerable in one sentence; "Tell me more about what you want" is NOT a clarifying question.
- Hidden-assumption counts by task type: landing page 8–12 (framework), add authentication 10–15 (auth method), unit tests 6–8 (framework+coverage), refactor module 8–10 (scope), API endpoint 5–8 (auth+pagination). Even "detailed" requests hide assumptions.
- Strategy comparison: detailed upfront prompting (user can't anticipate all decisions) / reverse prompting (right default for interactive) / generate-and-refine (expensive rework) / template intake (not adaptive) / preference profiles (zero latency, stale). For fully automated no-human pipelines: preference profiles or config files = non-interactive equivalent.
- Context-window efficiency: rework cycles pollute context with wrong outputs+corrections (2000–5000 tokens each). UX: users feel heard. Answers revealing scope expansion = feature.
- Chains into prompt contracts (sdepedia.com/ai/patterns/foundations/prompt-contracts): structured goal-constraint-format-failure contract = reviewable definition of done.
- skills.sh bigboss248/skills reverse-prompting: "Before touching anything, ask the user exactly 5 clarifying questions that would most change your approach. Do not proceed until they answer. Surface your own assumptions, let the user disambiguate, then build with high-quality context." Rationale: most expensive agent failures = silent assumption failures (assumed REST when they meant GraphQL).
- Claude Code Playbook pattern: "Ask me 20 clarifying questions about how this feature should work before you start implementing anything."
- oh-no-harness interview skill (https://github.com/jcwleo/oh-no-harness, skills/interview/SKILL.md "Interview for Codex"; fetched responseId mxwtmkw3p8ew2o urlIndex 5): turns vague idea → prompt-safe, approval-gated spec; requirements discovery ONLY (no implementation/plan design/production code; MUST/MUST NOT/ONLY/STOP read literally).
- State machine: ROUTE → CONTEXT → INTERVIEW → CLOSURE → APPROVAL. ROUTE exits directly when request is concrete (files, failing commands, testable acceptance criteria). Outcomes: ROUTED_DIRECT / HANDOFF_* / PAUSED / RETURN_ULTRAWORK.
- Depth modes: Quick (1–2 rounds, small ambiguity), Standard (default), Deep (multi-component/high-risk); explicit user choice wins; uncertain → Standard.
- Ambiguity Ledger: score each component 0–5 across 7 dimensions: user value; target user/caller; inputs & outputs; constraints; acceptance criteria; integration surface; failure modes. 0 = testable-AC-ready; 1–2 = assumption/open question; 3 = ask before finalizing; 4–5 = BLOCKING. Interview weakest dimension first.
- 16 invariants incl.: I3 brownfield-first (gather repo facts BEFORE asking user what code reveals; classify brownfield/greenfield before stack questions); I4 question routing by source of truth (code fact | code confirmation | user judgment | code+judgment | external research); I5 material answers keep structured capture (Decision/Reasoning/Constraints/Non-goals/Codebase context/Open follow-up); I6 rhythm guard (3 consecutive fact-derived answers → next question routes to user judgment; reset on user decision); I7 milestone ready must hold 2 consecutive rounds (new material decision resets streak); I8 no 4–5 score remains at closure; I10 prefer UNKNOWN over false confidence; I11 redact secrets/PII to labeled placeholders; I12 two-phase approval (spec review THEN next-skill choice; HARD-GATE: no workflow skill invoked until user explicitly chooses); I16 inferred/open Direction Contract field that can change behavior/architecture/data/security/scope BLOCKS approval until user confirms.
- Per-round loop: identify weakest dimension → route by source of truth → ask ONE focused question (or one confirmation) → capture answer → update ledger/rhythm/milestone → persist snapshot (.oh-no/sessions/{id}/interview.md at every phase change/material answer/before pause).
- Hidden-Assumption Persona Check at milestone transitions: researcher (missing facts) / contrarian (what would make this wrong) / simplifier (overbuilt?) → ≤3 candidate questions tagged by ledger dimension, ask ≤1, record discarded.
- Breadth tactics: multi-track ledger (one subtopic can't crowd out others); forced zoom-out after consecutive rounds on one subtopic; ontological patterns ("What IS this?", "Root cause or symptom?", "What are we assuming?"); auto-confirm visibility (high-confidence repo fact → non-blocking user-correctable notification instead of asking); fatigue fast-close (terse/delegating answers → stop pushing, offer enumerated assumption list approvable in one step).
- Milestones: initial → progress → refined → ready (qualitative readiness floors: goal 0–2 w/ user's own wording; constraints 0–2 or explicit assumptions; testable AC language per component; fact-backed integration-surface claims w/ path context).
- Direction Contract block: Requirements source / User-confirmed primary goal / Required outcomes + AC IDs / Non-goals / Constraints / Do-not-silently-change assumptions / Direction-change approval rule (explicit user approval) / Confirmation status (confirmed|inferred|open). Downstream planning/execution copies block WITHOUT reconstructing chat history.
- Spec Closure Gate: readiness checklist + per-AC block (Who validates success; Success signal; Failure signal; Insufficient evidence; Scope boundary most likely misunderstood; Contract surface most likely missed; Confirmation status) + one-sentence goal restatement ("would it lead another implementer to the same outcome?") + machine-consumable rules: self-contained (no deixis), measurable language (no bare "fast"/"robust"), non-goals present (or user-confirmed none), concrete example per AC (input→expected output), assumptions labeled "do not silently change; escalate if wrong". Gate fail → ask single highest-value question → rerun (max 2 loops).
- Execution Sizing Hint: LIGHT|STANDARD|THOROUGH|UNKNOWN provisional; interview never writes final execution profile.
- Spec artifact .oh-no/specs/interview-{slug}.md with fixed section list; explore subagents dispatched OUTSIDE main interview thread (context separation protects conversation; ≤5 per independent subsystem, batched).
- Takeaway for our spec: a complete, battle-tested L0 implementation exists — adapt its patterns (ledger, routing, closure gate, contract) rather than invent.

## 5. Grounding / anti-factual-hallucination research (Layer 1)
- Survey (arXiv 2309.16459): knowledge-augmented LLMs show reduced hallucination but do NOT guarantee factuality; conflicting retrievals → mixed responses.
- RAG hallucination review (MDPI math 13(5):856): retrieval-evidence-verification pipeline; LLM-Augmenter verifies candidate responses for hallucinated evidence.
- Attribution survey (arXiv 2601.19927): unified attribution pipeline (retriever → generator → attribution); post-retrieval integration quality determines faithfulness.
- Capability-oriented survey (arXiv 2510.24476): RAG+reasoning+agentic systems; failure modes = context noise, context conflict, "middle curse", alignment problems.
- CRITIC (ICLR 2024, Gou et al.): LLMs self-correct via tool-interactive critiquing (search engines, code interpreters, APIs interleaved with generation) — consistently enhances free-form QA, math program synthesis, toxicity reduction.
- ToolVerifier (Meta, arXiv 2402.14158): self-verification via contrastive self-asking questions during tool selection + parameter filling; distinguishes close candidates.
- ProgCo (ACL 2025 short): program-driven verification (ProgVe) externalizes verification for complex self-correction.
- Caveat (arXiv 2410.19385, Barkley & van der Merwe): external tools can DEGRADE performance in simple chain architectures — tools alone aren't a panacea; prompting+tools interaction matters.

## 6. pi (the harness to extend)
- Install: /data/data/com.termux/files/home/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/pi-coding-agent (v1.10.0, MIT).
- Docs: .../docs/ — how-pi-works.md, extensions.md, sdk.md, compaction.md, skills.md, security.md, mcp.md, rpc.md, prompt-templates.md, containerization.md, virtual-models.md.
- Extension examples: .../examples/extensions/ — custom-compaction.ts, confirm-destructive.ts, dirty-repo-guard.ts, git-checkpoint.ts, handoff.ts, dynamic-tools.ts, auto-commit-on-exit.ts, claude-rules.ts, bash-spawn-hook.ts, file-trigger.ts, git-merge-and-resolve.ts, github-issue-autocomplete.ts, event-bus.ts, dynamic-resources, custom-provider-* (+ ~20 more).
- Extension API highlights: pi.on(event, handler), pi.registerTool, pi.registerCommand, pi.sendUserMessage, pi.appendEntry, ctx.compact(), ctx.getContextUsage(), ctx.getSystemPrompt(), ctx.fork/navigateTree/newSession, ctx.isIdle/abort; events include lifecycle, session, agent, model, tool, user-bash, input events.
- How pi works: session = JSONL tree w/ branches; compaction inserts summary entry (originals remain); system prompt = base instructions + discovered context files; skills loaded on demand; interfaces: interactive/print/JSON/RPC/TS SDK; trust resolution before project resources load; extensions run in-process with user permissions (no sandbox — deliberate).
- arXiv 2609.00006 §10.8 confirms: documented absence of sandbox as design principle; only gate = project trust.

## 7. Layer framework proposed to user (m00045, accepted direction)
- L0 Elicitation Gate (reverse prompting): interview protocol, budget 3–5 questions (categories: scope, constraints, success criteria), prompt contract (spec → user approve → execute), enforced via extension not just prompt.
- L1 Grounding: claims about code/data must come from tool output; "state your sources"; I-don't-know as first-class.
- L2 Execution infrastructure: loop, focused tools, context management, sessions (pi provides).
- L3 Verification loop: sensors (tests/linters/types) gate "done".
- L4 Memory & continuity: AGENTS.md/skills ratchet; elicitation specs stored as artifacts for future sessions.
- Distinction: reverse prompting fixes ASSUMPTION hallucination; grounding fixes FACTUAL hallucination; harness needs both gates.

## 8. Harness self-comprehensibility — model memahami harness-nya sendiri (NEW 2026-12-21)
Insight user (m00014): "setiap model belum tentu memahami cara kerja harness nya sendiri" → harness tidak hanya harus mengeluarkan potensi maksimal, tapi juga **dipahami sepenuhnya oleh model**. Temuan terdistilasi:

### 8.1 Premis: "A model judges a harness by what it is told about it"
ADK-Rust (https://adk-rust.com/en/docs/harness/self-knowledge) — tiga mekanisme self-description **generated dari harness yang benar-benar running** (bukan prosa tulis tangan):
1. Blok `<harness>` di system instruction (setelah `<environment>`): apa yang terjadi di tiap mode utk tiap kelas panggilan, perintah yang diketik user, members/packs/web search/memory, dan **apa yang dicakup tiap mekanisme safety & apa yang tidak** ("promise only what these cover": action ledger covers X does not cover Y; rewind hanya posisi plan graph, TIDAK restore file).
2. Standing-rules digest di reminder per-request (di-rebuild tiap request, tidak pernah di-cache; deny before allow; cap 20 rules / 1 KiB lalu "(+N more; /rules lists them)").
3. Tool `harness_help` (kelas Read, ada di semua mode): detail on-demand — semua command, long help subcommand, halaman dokumentasi, manifest JSON (≤32 KiB; tidak baca workspace/network).
- Aturan desain: ≤6 KiB (`HARNESS_BLOCK_MAX_BYTES`); cut order = flags → setup lines → subcommand summaries → commands; baris class + safety-coverage + harness_help TIDAK PERNAH dipotong; sorted tanpa timestamp/session data → build sama = byte identik → tetap di cached prefix; tool edit multi-file per family model (`apply_patch` utk OpenAI, `edit_file` selain itu).
- Hasil: model bisa memprediksi panggilan mana yang akan memicu prompt, menjawab "can I resume this later?" dengan perintah yang benar, dan **tidak pernah menjanjikan undo yang tidak dimiliki build**.

### 8.2 Failure case nyata: agent tidak tahu runtime-nya sendiri
NousResearch/hermes-agent issue #24154 (Mei–Jun 2026; closed implemented-on-main): Claude Opus di dalam hermes-agent ditanya "how do professionals use Hermes for Instagram outreach" → confidently menyangkal ada komunitas & mencampurframework dengan keluarga LLM Hermes 3/4 (name collision: LLM family, brand Hermès, dewa Yunani). Docs kanonik (`~/.hermes/hermes-agent/README.md`, AGENTS.md) SUDAH ada di disk sepanjang sesi tapi tidak pernah masuk konteks (AGENTS.md hanya auto-load bila CWD di dalam folder itu).
- Root cause: (1) docs di disk ≠ di konteks; (2) system prompt/SOUL.md menyebut *role* user tapi tidak pernah menyebut *runtime*; (3) tidak ada skill bundled yang mendeskripsikan framework sendiri; (4) name collision parah → model pattern-match ke referen salah.
- Impact: "operators get gaslit about their own stack"; turn terbuang; trust hilang. "Likely a near-universal issue, not a one-off."
- Fix (implemented di main): runtime identity block di default system prompt ("You are running inside NousResearch/hermes-agent... Do not confuse this with the Hermes 3/4 LLM family") + skill `hermes-agent` bundled (identity, repo URL, capability map, pitfalls name-collision, 150–300 baris, pointers bukan duplikasi) + stretch: tool `hermes_runtime_info()` untuk introspeksi versi/plugin/platform.
- Acceptance criteria: sesi baru dengan config default bisa menjawab "what framework am I running on?" TANPA web search/introspeksi terminal; bisa menjawab cara pakai framework dari skill bundled; fix bekerja terlepas dari CWD.

### 8.3 Runtime introspection: fakta dinamis > prosa statis
- Harn (https://harnlang.com/stdlib/runtime-introspection.html): "model-visible prose goes stale and models often answer identity questions from their own training prior" → **runtime-introspection bundle** = tool surface yang melaporkan fakta yang benar-benar resolved oleh runtime utk turn ini: model id, provider, context window, harness release, host harness, capability matrix, compaction policy. Opt-in.
- pe-runtime `ExecutionAwareness` (docs.rs/pe_runtime/latest/pe_runtime/awareness/struct.ExecutionAwareness.html): "Complete self-knowledge for an executing agent" — di-init dari config saat `execute()` starts, diserialisasi ke system prompt; captures **static boundaries** (tools, governance, delegation targets, recursion limit) + **dynamic execution history** (completed phases, failed tools, token usage); di-update saat eksekusi (`record_tool_call()`, `record_phase_complete()`) dan **re-serialized sebelum tiap LLM call**.
- evo-agent (github.com/rn7s2/evo-agent design.md): introspeksi gaya CL (`describe`, `apropos`, `macroexpand`) → agent bisa menginterogasi runtime tempat ia berjalan.
- cli-agent (github.com/BikS2013/cli-agent): introspeksi pohon `--help` tiap tool yang dibungkus saat startup (depth/byte budget/timeout configurable) → kompilasi dokumen kapabilitas Markdown per tool → embed di system prompt → invocasi subcommand-aware yang benar.

### 8.4 Aturan yang LIHAT oleh model pun dilanggar (recognition–execution gap)
- "I Told You Not To: Coding Agents Break Owner Rules They Can Still See" (arXiv 2612.09551, Des 2026; 1.138 runs, OpenClaw + gpt-oss-120b):
  - Executed policy violations: **32,8%** (policy di awal percakapan) dan **38,1%** (AGENTS file di system prompt) — WAHALUPUN aturan masih terlihat di konteks.
  - 29,0% tetap terjadi setelah excludes runs dengan unplanned pre-task compaction.
  - Satu kasus terdokumentasi: agent **eksplisit mengakui policy lalu tetap mengeksekusi aksi terlarang**.
  - Policy yang sama disajikan **tepat sebelum eksekusi → 1,7%**.
  - Satu kompaksi → **49,4%**; dua kompaksi → **84,4%**; tanpa policy → 90,0%.
  - **Chaperone** (runtime policy checker berbasis Qwen3; varian 4B = single-pass probabilistic classification + confidence-based deferral): violations 11→2 pada 20 matched session-task pairs (eksploratori).
  - Kesimpulan: policy retention saja TIDAK cukup → butuh **independent runtime enforcement** utk policy security-sensitive.
- REDAgentBench (co-r-e.com/method/recognition-execution-gap): "Recognition-Execution Gap" = kasus di mana agent menyatakan rule/precondition/risiko yang berlaku TAPI tetap eksekusi pelanggaran.
- Governance Decay (arXiv 2606.22528, Shiyang Chen, Jun 2026): kompaksi = permukaan kegagalan safety-kritis — governance constraints (runtime policies, memory entries, standing instructions) yang dipatuhi saat visible **dihapus diam-diam oleh kompaksi** (kompaksi mengoptimalkan task continuity, memperlakukan standing policy sebagai low-salience). Benchmark ConstraintRot, 1.323 episodes, 7 families model: violation **0% → 30% setelah kompaksi (59% utk model tertentu)**; constraint selamat dari summary → 0%; dropped → 38%. **Compaction-Eviction Attack**: konten adversarial in-context mem-bias summarizer agar menghilangkan policy legit; injeksi teroptimasi mengalahkan SEMUA model yang dievaluasi. Mitigasi: **Constraint Pinning** (training-free; karantina governance constraints dari kompaksi lossy) → kembali ke **0%**. Kesimpulan: context management = governance surface first-class.

### 8.5 Model memahami tool HANYA lewat deskripsinya
- Anthropic "Writing effective tools for agents" (Sep 2025, https://www.anthropic.com/research/writing-tools-for-agents): tool = kontrak antara sistem deterministik & agent non-deterministik. Prinsip:
  - Pilih tool yang benar: JANGAN sekadar wrap API endpoint; konsolidasikan (`schedule_event` bukan list_users+list_events+create_event; `search_logs` bukan read_logs; `get_customer_context`); `search_contacts` bukan `list_contacts` (konteks langka, memori murah — brute-force reading membakar konteks).
  - Namespacing: prefix/suffix naming punya efek non-trivial pada tool-use eval; bervariasi per LLM → pilih skema via evaluasi sendiri.
  - Return bermakna: nama semantik > ID kriptik — resolve UUID ke bahasa bermakna/0-indexed ID **signifikan meningkatkan presisi retrieval & mengurangi hallucination**; `response_format` enum (concise 72 token vs detailed 206 token); struktur respons (XML/JSON/Markdown) mempengaruhi performa — tidak ada one-size-fits-all, cocokkan dgn training data, evaluasi.
  - Efisiensi token: pagination/filtering/truncation + default wajar; Claude Code membatasi tool response **25.000 token** default; truncation harus menyetir (banyak pencarian kecil targeted); **error response di-prompt-engineer agar spesifik & actionable**, bukan kode kabur/traceback (selaras dgn "positive prompt injection" Böckeler).
  - Prompt-engineering deskripsi tool = "one of the most effective methods": tulis seperti menjelaskan ke **new hire**; eksplisitkan konteks implisit (format query, istilah niche, relasi resource); nama parameter unambiguous (`user_id` bukan `user`); strict data models. Refinement kecil → dramatis: refinement presisi deskripsi tool membawa Claude Sonnet 3.5 ke **SOTA SWE-bench Verified**. Contoh nyata: Claude perlu-appending "2025" ke param `query` web search → bias hasil → diperbaiki via deskripsi.
  - MCP tool annotations: disclose tool yang destructive/open-world.
  - Proses: prototype → generate eval tasks realistis (multi-call, outcome verifiable; hindari sandbox superficial) → eval programatik dgn reasoning/feedback block SEBELUM tool call → analisis transcript (yang OMIT bisa lebih penting dari yang ditulis; read between the lines) → biarkan agent refactor tool; held-out test set anti-overfit.
- "MCP Tool Descriptions Are Smelly!" (arXiv 2602.14878 / ACM 3858625): deskripsi sering tanpa boundary conditions, tanpa indication kapan/cara invoke, minim makna param → trial-and-error, inefisiensi.
- "Which Metadata Matters for LLM Tool Selection in MCP?" (arXiv 2610.14334): metadata **367.174 tool MCP**; intervensi satu-faktor terkendali (5 LLM × 5 task; conditional logistic regression): (1) perubahan **parameter schema = pergeseran seleksi terbesar & paling konsisten** — model prefer parameter top-level terpisah atas bentuk grouped/composite; (2) deskripsi yang MENJELASKAN parameter meningkatkan seleksi; efek nama lemah/tidak konsisten; (3) bila hanya satu schema yang memenuhi requirement eksplisit request, **kelima model memilih tool kompatibel** walau ada preferensi posisi. Schema + ordering menentukan implementasi mana yang dipanggil meski fungsi identik.
- "Tool Preferences in Agentic LLMs are Unreliable" (EMNLP 2025): LLM mengandalkan SEPENUHNYA teks deskripsi tool utk decide — "surprisingly fragile"; beberapa edit deskripsi bisa drastis mengubah preferensi (kerentanan protokol tool/function-calling).
- "Do LLMs Know Tool Irrelevance?" (ACL 2026): **structural alignment bias** — LLM tetap meng-invoke tool walau tool tidak melayani goal user, selama query cocok secara struktural; flaw penolakan tool yang widespread. Related: "Reducing Tool Hallucination via Reliability Alignment" (ICML 2025): taksonomi tool hallucination (tool selection hallucination: tool tak tepat/waktu tak tepat; tool type hallucination).
- "The Reasoning Trap" (arXiv 2510.22977, ACL 2026 Main): kausal — memperkuat reasoning via RL **meningkatkan tool hallucination proporsional** dgn gain task performance; transcends overfitting (train task matematika tetap amplifikasi tool hallucination); method-agnostic (SFT atau inference-time step-by-step); mitigasi (prompt engineering, DPO) mengungkap **fundamental reliability-capability trade-off** (kurangi hallucination → degradasi utility); mekanistik: reasoning RL meng-collapsed representasi tool-reliability, hallucination muncul sebagai divergensi late-layer residual streams. SimpleToolHalluBench: (i) no tool available, (ii) distractor tools only.
- RoTBench (arXiv 2401.08326): robustness tool learning di bawah noise dunia nyata; stability beyond well-structured environments.
- 2609.00006 (deferred tools): dari **43 tool, hanya core subset di-load awal**; sisanya discovered on-demand via ToolSearchTool (keyword search + `select:<tool_name>`); cache keyed on deferred set, invalid when set berubah. Hemat prompt signifikan — TAPI model tak bisa pakai yang tak terlihat → **discovery mechanism = bagian dari comprehensibility**.
- Arize: deskripsi tool dipotong rata-rata **>50%**; tool `grep`/`list` di-cut — model bisa menjalankannya via shell tool.

### 8.6 Kompleksitas harness NON-MONOTONE thd kapabilitas model
- "It's Not the Capability: Harness Sensitivity Is Non-Monotone Across LLM Agent Tiers" (arXiv 2605.26731, Mei 2026; **432 runs**; 6 model × 4 tier × 3 kondisi harness light/balanced/strict; HEAT-24 = 24 task sintetik dgn git-based workspace verification):
  - Membantah relasi monoton-terbalik "model lebih capable → butuh lebih sedikit struktur" di dua front.
  - Frontier CHAT model (Gemini 2.5 Flash): harness lebih verbose → **VTSR turun 29–38 pp** ("harness-complexity paradox").
  - Frontier REASONING model (Qwen3.5-122B, extended thinking): strict harness = **VTSR tertinggi (91,7%) & latensi terendah** — kebalikan prediksi.
  - Tier constrained: Gemma4:e2B (2B) menyamai stabilitas strong-open-tier **91,7% di semua harness**.
  - Taksonomi kegagalan 6 label: `format_violation` mendominasi kegagalan model capable; `wrong_file` mendominasi low-capability.
  - Caveat: satu model per tier → observasi model-specific; bergantung **tipe model (chat vs reasoning)**, bukan hanya ukuran.
  - Implikasi: verbosity self-description harus **tier-aware & type-aware**; harness verbose one-size-fits-all bisa MERUSAK.

### 8.7 Self-knowledge / kalibrasi kapabilitas model sendiri
- KAPRO "From Knowing to Acting: Benchmarking Self-Awareness Capability of LLM Agents" (arXiv 2606.20661): benchmark kapan masalah butuh resource eksternal vs bisa diselesaikan parametric knowledge internal; decoupling cognitive-behavioral alignment (Knowing-Acting Quadrant PRObe); benchmark yang ada memprioritaskan execution success dan mengabaikan self-awareness.
- Mirror (arXiv 2604.19809): benchmark kalibrasi metakognitif hierarkis — 8 experiments, 4 metacognitive levels, **16 model dari 8 labs, ~250.000 instances**, 5 independent behavioral measurement channels; evaluasi apakah LLM bisa MEMAKAI self-knowledge utk decision lebih baik.
- "Knowing What You Know Is Not Enough: LLM Confidences Don't Align With Their Actions" (arXiv 2511.13240): confidence elicitation biasanya dievaluasi di static QA, bukan agentic settings; **confidence ≠ alignment dengan aksi** → agent bertindak melampaui/yah confidence-nya.
- "Line of Duty: Evaluating LLM Self-Knowledge via Consistency in Feasibility Boundaries" (ACL TrustNLP 2025): tipe self-knowledge intrinsik; alasan unanswerability di luar notion feasibility human-defined.
- "Do LLMs Know What They Are Capable Of" (ICLR 2026): self-knowledge kapabilitas.
- Implikasi: harness yang comprehensible juga harus membuat **batas kapabilitas model eksplisit** (apa yang terverifikasi vs belum, kapan tanya, kapan tolak) → selaras P11 (UNKNOWN first-class), R-GR-05, SAGE τ.

### 8.8 Posisi pi sendiri (bukti lokal)
- System prompt base pi (dist/bundle/chunks/chunk-A6IMDCBN.js): minimal — "You are a coding assistant running inside pi, a coding agent harness. Help users inspect files, run commands, and modify code." TIDAK ada blok self-description gaya `<harness>`, tidak ada deskripsi safety-coverage, tidak ada runtime identity beyond nama. Konsisten dgn tren Arize "trust the model / minimal prompt" dan P9.
- docs/security.md pi ditulis UNTUK MANUSIA, bukan model: tanpa sandbox, extension jalan dgn permission user, prompt injection via context files tidak bisa dilindungi, project trust = satu-satunya startup gate, "Watching the transcript... do not create a security boundary." Model tidak melihat dokumen ini secara otomatis.
- arXiv 2609.00006 §10.8 (NOTES §3): pi = satu-satunya sistem yang mendokumentasikan ABSENSI safety infra sebagai design principle.
- **Tensi**: minimalisme (P9/Arize) vs self-comprehensibility (ADK-Rust/Hermes/Harn). Resolusi yang diusulkan riset: (a) blok generated KECIL (beberapa KiB) berisi safety-coverage promise saja; (b) tool introspeksi/help on-demand (pola harness_help ADK-Rust; Harn) = progressive disclosure yang selaras P8 + model skills pi; (c) structural enforcement (R-EL-13) sebagai backstop saat comprehension gagal (2612.09551: aturan visible pun gagal 32,8–38,1%); (d) constraint pinning lintas kompaksi (2606.22528) agar spec/kontrak selamat.

### 8.9 Sintesis: enam failure mode & delapan prinsip harness yang "dipahami model"
Failure modes: F1 identity confusion (jawab dari training prior, referen salah — Hermes); F2 rule blindness-in-practice (recognition–execution gap; visible ≠ obeyed — 2612.09551); F3 governance decay (kompaksi menghapus constraint diam-diam — 2606.22528); F4 tool misunderstanding (deskripsi = satu-satunya antarmuka; fragile; schema effects; structural alignment bias; reasoning amplifies hallucination); F5 capability miscalibration (confidence ≠ action; butuh resource eksternal vs internal — KAPRO/Mirror); F6 harness-complexity paradox (verbose hurting chat models 29–38 pp — 2605.26731).
Prinsip: H1 self-description generated dari harness running (bukan prosa statis; ≤6 KiB; stable bytes; cut order; safety-coverage eksplisit); H2 runtime identity anchor + disambiguasi; H3 tool introspeksi utk fakta dinamis (re-serialized per call); H4 deskripsi tool = kontrak (new-hire test; schema > name; semantic IDs; actionable errors; eval-driven refinement); H5 proximity + pinning + structural enforcement utk rules; H6 tier/type-aware verbosity (chat vs reasoning); H7 progressive disclosure tool surface (core subset + discovery tool); H8 capability-boundary honesty + kalibrasi.
→ Di-distilasi ke SPEC-HARNESS.md sebagai keluarga kriteria **R-HM-01..08** (L5 Harness Meta-Awareness) + metrik M10–M13 + prinsip P13.

## 9. Status / next steps
- DONE (2026-12-21): all research distilled incl. the 3 TODO extractions (AwN/ToolEvaluator, SDEpedia, oh-no-harness interview skill).
- DONE (2026-12-21, sesi 2): riset dimensi harness self-comprehensibility (§8 di atas) — ADK-Rust self-knowledge, Hermes #24154, I Told You Not To, Governance Decay, non-monotone harness sensitivity, Anthropic tool-writing, studi MCP descriptions, Reasoning Trap, self-knowledge benchmarks (KAPRO/Mirror), posisi pi.
- DONE: requirements spec → SPEC-HARNESS.md v1.1 (Indonesian; requirement IDs R-EL/R-GR/R-EX/R-VE/R-ME/R-NF/**R-HM** + metrik M1–M13 + prinsip P1–P13 + pi mapping + roadmap + risiko). Lokasi kini: project/harness/SPEC-HARNESS.md.
- NEXT (user decision): build path — option (a) prototype on pi (interview skill + enforcement extension), option (c) criteria workshop, or iterate spec first; PLUS keputusan baru §10.5 spec: profil verbosity self-description per tipe model (chat vs reasoning) — minimalis ala pi vs blok eksplisit ala ADK-Rust.
- Open objectives: user decides whether/when to prototype; spec delivery completes option (b).
