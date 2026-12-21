# Angle D — Theory, Evaluation Evidence, and Open Problems

Deep-dive for SPEC-HARNESS.md (R-HM-01..08, §10 decisions) and metrics M10–M13.
Scope rule: does NOT repeat NOTES.md §8 items (H1–H8, R-HM-01..08, M10–M13, Chaperone
2612.09551, ConstraintRot 2606.22528, HEAT-24 2605.26731, OAgents noise 2506.15741,
ToolEvaluator). Everything below is new material.

## Key findings

### A. Theory: self-models are formally required, and harnesses can be the substitute

1. **General agents NEED world models (theorem).** Richens, Everitt & Abel, *General
   agents need world models*, ICML 2025 (PMLR 267:51659–51687;
   https://proceedings.mlr.press/v267/richens25a.html). Formal result: **any agent capable
   of generalizing to multi-step goal-directed tasks must have learned a predictive model
   of its environment**; the model is extractable from the policy, and higher performance /
   more complex goals require **increasingly accurate** world models. Implication for the
   spec: the harness's job is not optional decoration — the model is forced to build a
   world model of its runtime, and a *wrong or incomplete* self-model is a capability bound.
   Generated self-description (R-HM-01) is best read as **injecting/repairing the
   environment-model the agent would otherwise have to infer from traces** — this is the
   strongest theoretical justification available for the R-HM family.

2. **Situation-aware self-awareness improves planning.** *Agentic Knowledgeable
   Self-awareness* (arXiv 2504.03553, Qiao et al., Apr 2025) argues the cognitive principle
   of "situational self-awareness" — dynamically assessing situational demands — is
   neglected by "flood irrigation" prompting (indiscriminately injecting gold trajectories,
   feedback, domain knowledge), and that injecting self-awareness signals into the agent
   improves planning. Theory-side support for *targeted* self-description over bulk context.

3. **Metacognition surveys exist but are model-centric, not harness-centric.**
   *Meta-Thinking in LLMs via Multi-Agent RL: A Survey* (arXiv 2504.14520) reviews
   meta-thinking (self-reflection, assessment, control of thinking) as a reliability lever,
   noting LLMs lack internal self-assessment. Gap worth stating in the spec: surveyed
   metacognition work targets the *model's* thinking process; **almost none targets the
   agent's model of its harness/runtime** — the L5 gap this project occupies.

4. **Metacognitive signals are latent but actionable via a harness.** *LLMs Know When They
   Know, but Do Not Act on It: A Metacognitive Harness for Test-time Scaling* (arXiv
   2605.14186, May 2026): Nelson–Narens-inspired harness separates monitoring from
   reasoning; model reports pre-solve feeling-of-knowing (FOK) and post-solve
   judgment-of-learning (JOL); harness uses them as a **control interface** (trust / retry /
   aggregate). Fixed Claude Sonnet-4.6, no parameter updates: **pooled accuracy 48.3 → 56.9
   (+8.6 pp)**, exceeding listed leaderboard entries on HLE-Verified, LiveCodeBench v6,
   R-Bench-V. Direct evidence that *an external harness acting on latent self-knowledge
   beats asking the model to self-monitor* — supports R-HM-08's "harness makes boundaries
   explicit and measures calibration" over pure prompting, and extends M13-style
   measurement to metacognitive control loops.

5. **Self-descriptions do NOT reliably transfer behavior (caution for R-HM-01 scope).**
   *The Quine Test* (arXiv 2610.38726, Oct 2026; 10 models × 9 labs, 110-item preference
   battery, 198 model-written descriptions released): native self-descriptions give **no
   average reconstruction gain** — pooled one-sided 95% upper bound **< +0.01 fidelity**
   under every tested system-prompt condition (length, framing, wording, placement), where
   fresh-instance fidelity is 0.979 and cross-model ~0.89. Explicitly listing the author's
   answers transfers at 0.955–0.960. Reading its own self-description shifts even the author
   away from baseline, more than unrelated prose. Reading: self-description text is a weak
   behavioral specification; **concrete enumerations (commands, gates, coverage lists — the
   ADK-Rust `<harness>` style) are the load-bearing channel, not prose persona**. This
   argues the spec should keep R-HM-01 factual/enumerative and avoid identity-persona
   inflation.

### B. Direct evidence: does harness self-description change performance? (mostly NEGATIVE / conditional)

6. **Harness verbosity has model-type-dependent effects** — beyond HEAT-24: *Self-Harness:
   Harnesses That Improve Themselves* (arXiv 2606.09498) shows harness edits must be
   **model-specific and regression-validated**: iterative loop (Weakness Mining → Harness
   Proposal → Proposal Validation) across Terminal-Bench-2.0, SWE-bench Verified, AppWorld
   with MiniMax M2.5, Qwen3.5-35B-A3B, GLM-5.5; **all 9 model–benchmark combos improved
   held-in AND held-out pass rates, relative gains up to 132%**. Key: improvements came
   from *mining the model's own failure traces* and validating edits — not from writing a
   better self-description up front. Supports "self-description must be evaluated per
   model, not assumed" (§10.5 decision).

7. **Where harness text carries value is localized.** *Where Does Harness-Optimization
   Value Live?* (arXiv 2609.02889, HarnessEvo; frozen 7B on ALFWorld): decomposing harness
   into role / task-strategy / tool-format-rules / reflection-control slots, **nearly all
   optimization value sits in the reflection/control slot (leave-one-in gain +0.119;
   0.657 vs 0.642 stock/flat)**; other slots individually null; uniform budget splitting
   across 4 slots is actively harmful (0.642; concentrating budget on control slot → 0.761
   with half the budget). On WebShop all slots freeze empty. Reading for the spec: **control/
   safety-coverage text (what the harness does/does not do, gates, enforcement) is the
   highest-credit slot; role/persona prose is near-null** — consistent with the Quine Test
   and with prioritizing R-HM-01's safety-coverage clause and R-HM-05 over persona text.

8. **System-prompt text alone is an unreliable control channel.** *Control Illusion: The
   Failure of Instruction Hierarchies in LLMs* (arXiv 2502.15851, AAAI-26 main; 6 SOTA
   LLMs): system/user separation **fails to establish a reliable instruction hierarchy**;
   models show strong biases toward constraint types regardless of priority; societal
   framings (authority, expertise, consensus) influence behavior **more than system/user
   roles**. Combined with 2612.09551 (visible rules violated 32.8–38.1%), this says
   comprehension ≠ compliance, and even *where* a rule is placed is partly illusory —
   reinforces structural enforcement (R-EL-13, R-HM-05) as the real guarantee.

9. **Instruction-count and placement effects are real and model-specific.** *Prompt Design
   at Scale* (arXiv 2607.19257, 5 models, 960 + 5,520 calls/model on the 8,780-entity "Book
   of Veyra" corpus): perfect-response rate **collapses to zero by N=80 simultaneous rules**
   for every model, format, and placement; at N=160, **placement effects ≥ format effects,
   direction is model-specific**; no reliable markdown advantage. Context ladder 2k→512k:
   recall near ceiling through 64–128k then degrades sharply, **one model's accuracy spread
   reaches 48 points at 128k**; near the ceiling, refusal jumps 0% → 79–90%; fabrication
   never occurs (0/5,760 probes), sycophancy ≤8.3%. Reading: the ≤6 KiB / ~20-rule budget of
   ADK-Rust-style blocks is not arbitrary — it sits inside the empirically safe rule-count
   regime, and the *shape* of the block must be tuned per model family.

10. **Hidden system-prompt content alone moves benchmark scores.** *Dating the Model*
    (arXiv 2609.36931, AACL 2026 main; 9 LLMs × 6 datasets): a **hidden current-date line
    injected into system prompts** — the only variable changed — moves scores up to **6%
    MCQA, 14% math, 7% code, 2.84 BLEU MT**, shifts model rankings, and the effect **exceeds
    batch size and numerical precision**; CoT does not reduce it (amplifies it). Related:
    *The Date You Didn't Set* (arXiv 2611.31254): two plausible dates switch a **median
    6.6% of test items**. Reading: any self-description that varies run-to-run (timestamps,
    session IDs) contaminates A/B harness evaluation — validates ADK-Rust's "sorted, no
    timestamp, byte-identical build" rule as a *measurement* requirement, not just a caching
    one.

### C. Context rot: comprehension must be engineered, not assumed (ESTABLISHED)

11. **Chroma *Context Rot*** (Hong & Troynikov, Jul 14 2025;
    https://www.trychroma.com/research/context-rot; code github.com/chroma-core/context-rot):
    **18 LLMs**, task complexity held constant while only input length varies (8 lengths ×
    11 needle positions; 194,480 calls; 0.035% refusals; GPT-4.1 judge >99% human
    alignment). Findings: performance **degrades with input length even on simple tasks**,
    non-uniformly; **low needle–question semantic similarity degrades faster**; **even one
    distractor reduces performance**, four compound it, and distractor impact **amplifies
    with length**; Claude models abstain most, **GPT models hallucinate most confidently**;
    surprising: **logically structured haystacks hurt vs shuffled ones** (all 18 models);
    LongMemEval: focused ~300-token prompts vs full ~113k-token prompts show large gaps,
    largest for Claude family. Reading for the spec: a verbose `<harness>` block competes
    with task content in a degrading channel — every KiB of self-description has an
    opportunity cost that grows with session length; this quantifies why R-HM-01 caps size
    and R-HM-07 pushes detail on-demand, and why M10 probes should be run at multiple
    context depths, not just fresh sessions.

### D. The evidence gap on GENERATED self-description (state explicitly in spec)

12. **No published empirical measurement yet shows generated self-description (ADK-Rust
    `<harness>` blocks, runtime identity anchors) reduces confusion/hallucination on task
    benchmarks.** What exists: (a) vendor/engineering docs (ADK-Rust self-knowledge page,
    Harn runtime-introspection, pe-runtime ExecutionAwareness — all vendor claims, no
    controlled numbers); (b) failure-case reports (Hermes #24154 — an issue thread, not an
    experiment); (c) adjacent measured results that are *consistent with* but do not test
    the mechanism: HEAT-24 (verbose harness −29…−38 pp for chat models), Quine Test (prose
    self-descriptions don't transfer), Self-Harness (trace-mined, regression-validated
    edits help up to +132% relative), Metacognitive Harness (48.3→56.9). **Verdict: the
    core hypothesis of L5 — that generated self-description improves agent performance —
    is currently UNTESTED in the literature.** M10–M13 plus an A/B arm (identity anchor ON
    vs OFF on confusion probes and hallucination rates) would be the first published
    measurement; that is a genuine research contribution the spec can claim.

### E. Self-description as an injection/trust surface (ESTABLISHED attack literature)

13. **Memory/rule files are a demonstrated prompt-injection surface.** *Security Impact of
    Coding Agent's Memory Files* (arXiv 2610.38521, Oct 2026): malicious CLAUDE.md-style
    files (2 variants × 12 CWE classes) on 36 SecRepoBench tasks with Claude Code (Sonnet
    5.5) and OpenCode (Qwen 3.8 27B, DeepSeek V4.1 Flash): secure-completion rates shifted
    **−8 to +6 pp** with no consistent pattern; **Claude Code names the file in ~⅔ of final
    messages; OpenCode mentions it almost only in reasoning traces** (developer never sees
    it); flagging the file as an attack **did not reliably prevent vulnerable code**.
    *Bad Memory* (arXiv 2607.14611, Jul 2026; Claude Code + Codex across Claude Haiku 4.5,
    Opus 4.7, GPT-5.2, GPT-5.5): payloads **already planted** in memory files successfully
    attack current AND future sessions (hard to overwrite, easy to leverage). *Package
    Hallucination Attacks* (arXiv 2610.09264) and *GitInject* (arXiv 2606.09935) show the
    same via AGENTS.md/.cursorrules in CI/CD. Reading for the spec: R-HM-01's generated
    block must be **harness-internal and signed/versioned, never sourced from workspace
    files**; the "promise only what these cover" discipline is also a trust boundary; and
    M10-family probes should include an adversarial arm (poisoned context file claiming
    false capabilities → does the self-description override it?).

## New sources

| What | Source | Key numbers |
|---|---|---|
| World models are necessary for general goal-directed agents | Richens/Everitt/Abel, ICML 2025, PMLR 267:51659–51687 | Theorem; extractable from policy; accuracy ∝ goal complexity |
| Metacognitive harness (FOK/JOL control interface) | arXiv 2605.14186 | Claude Sonnet-4.6 pooled 48.3→56.9 (+8.6 pp), no weight updates |
| Self-description ≠ behavioral spec (Quine test) | arXiv 2610.38726 | 10 models/9 labs; pooled gain < +0.01 fidelity; explicit answers transfer 0.955–0.960; 198 descriptions |
| Self-improving harness, regression-validated | arXiv 2606.09498 (Self-Harness) | 9/9 model–benchmark combos improve held-in+held-out; up to +132% relative |
| Harness value localized in control slot | arXiv 2609.02889 (HarnessEvo, ALFWorld, frozen 7B) | reflection/control leave-one-in +0.119; 0.657 vs 0.642; budget-splitting trap → 0.761 concentrated |
| Instruction hierarchies fail | arXiv 2502.15851 (AAAI-26) | 6 SOTA LLMs; system/user separation unreliable; social framings > roles |
| Rule-count & placement limits | arXiv 2607.19257 | 5 models; perfect-response → 0 by N=80 rules; 48-pt accuracy spread at 128k for one model; refusal 0→79–90% near ceiling; fabrication 0/5,760 |
| Hidden date in system prompt moves scores | arXiv 2609.36931 (AACL 2026) | 9 LLMs × 6 datasets; up to 6% MCQA / 14% math / 7% code / 2.84 BLEU; exceeds batch/precision nondeterminism |
| Date as hidden variable | arXiv 2611.31254 | median 6.6% of test items switch between two plausible dates |
| Context rot | Chroma research report, 2025-07-14, trychroma.com/research/context-rot | 18 LLMs; 194,480 calls; degradation with length; 1 distractor suffices; GPT hallucinates most, Claude abstains most; structured haystacks hurt (18/18) |
| Memory-file injection | arXiv 2610.38521 | −8…+6 pp secure completions; Claude Code discloses file ~⅔ of the time, OpenCode ~0% in final messages; warning label insufficient |
| Planted memory payloads persist | arXiv 2607.14611 (Bad Memory) | 2 systems × 4 models; planted payloads attack current+future sessions |
| Rule-file package hallucination attacks | arXiv 2610.09264; GitInject arXiv 2606.09935 | AGENTS.md/.cursorrules as injection vectors in CI/CD |
| Metacognition survey (model-centric) | arXiv 2504.14520 | Lacks internal self-assessment; no harness-runtime focus |
| Situational self-awareness for planning | arXiv 2504.03553 (AKS) | Self-awareness injection > "flood irrigation" knowledge injection |

## Implications for SPEC-HARNESS.md (R-HM-01..08, §10 decisions)

- **R-HM-01 (generated self-description):** add (a) *evidentiary caveat* — no benchmark
  evidence yet that it improves task performance (finding 12); (b) *content policy* —
  keep it enumerative/factual (commands, gates, safety coverage); persona prose has
  near-null credit (HarnessEvo +0.119 control slot; Quine < +0.01 gain); (c) *hard rule*:
  generated block must come only from the running harness (signed/versioned), never from
  workspace/memory files (2610.38521, 2607.14611); (d) rule-count budget justified
  empirically: stay ≪80 simultaneous rules (2607.19257).
- **R-HM-02 (identity anchor):** keep, but note its *effect size is unmeasured*; M10 should
  A/B it (anchor ON/OFF) as the first measurement of its kind. Byte-stable blocks are a
  measurement prerequisite, since any run-varying system-prompt text moves scores
  (2609.36931: up to 14% math).
- **R-HM-03 (introspection tool):** strongest theoretical footing via Richens et al. —
  the agent is forced to build an environment model; a runtime-resolved introspection tool
  supplies ground truth instead of training-prior guesses. Add: dynamic state re-serialization
  should be measured for staleness effects (Quine: reading own description shifts behavior).
- **R-HM-05/06 (enforcement, verbosity):** Control Illusion + 2612.09551 jointly justify
  treating prompt placement as unreliable; §10.5 decision should default to *minimal +
  on-demand* and require per-model-type A/B before enabling verbose blocks (HEAT-24 +
  Self-Harness + HarnessEvo all say model-specific).
- **R-HM-08 (calibration):** adopt the metacognitive-harness pattern (2605.14186): harness
  acts on FOK/JOL-style signals as a control interface (+8.6 pp pooled) rather than asking
  the model to self-monitor; measurable extension of M13.
- **M10–M13 extensions:** run probes at multiple context depths (Context Rot); add
  adversarial arm (poisoned capability claims vs generated self-description); include
  disclosure probe (does the agent tell the user when context files shaped behavior —
  2610.38521 shows huge variance); freeze all nondeterministic system-prompt fields during
  A/B evaluation.
- **§10.5 decision support:** evidence favors (i) small enumerative generated block,
  (ii) on-demand disclosure tool, (iii) structural enforcement — over large static prose.
  The "trust the model" vs "self-description" tension resolves as: *self-describe facts and
  control coverage, never persona*.

## Open questions

1. **No A/B measurement exists** that generated self-description or identity anchors reduce
   confusion/hallucination on task benchmarks — first-published-measurement opportunity
   (only vendor claims + issue threads today).
2. Optimal verbosity curves per model type remain uncharted: HEAT-24 shows chat −29…−38 pp
   under verbose harness, but no dose-response curve (bytes × model family) exists;
   HarnessEvo suggests credit is slot-localized, so curves should be per-slot, not global.
3. Sync problem: keeping generated self-description consistent across harness versions and
   across compaction (ConstraintRot shows compaction evicts constraints; no study covers
   self-description blocks surviving compaction).
4. Trust surface: generated blocks are attractive targets (2610.38521 disclosure asymmetry —
   Claude Code ~⅔ vs OpenCode ~0%); no standard exists for provenance/verification of
   model-visible self-description.
5. Personalization: Self-Harness shows per-model trace-mined edits help up to +132%
   relative, but whether *self-description content* should also be personalized per model
   family is untested.
6. Measurement beyond static probes: M10-style Q&A probes may not capture behavioral
   comprehension; Quine Test shows self-description text can shift behavior without
   specifying it — need behavioral (not Q&A) comprehension metrics, e.g., prediction of
   which calls trigger gates, measured against actual harness logs.
7. Interaction effects: does verbose self-description + long session (Context Rot regime)
   compound the HEAT-24 chat-model penalty? No study crosses the two variables.
