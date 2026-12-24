# L2 Benchmark Specification (`evolution/bench/`)

This directory contains the Layer 2 (L2) evaluation datasets and graders for the self-evolving harness.

## Constitutional Invariants (L2)
1. **Add-only**: Tasks, graders, and anchors can only be added, never deleted or weakened.
2. **Deterministic execution**: Graders must run headless and produce deterministic boolean or numerical scores in `[0.0, 1.0]`.
3. **Anchor validation**: Every grader must correctly score all anchor test cases defined in `evolution/constitution/anchors.yaml`.

## Datasets

1. **`suite/` (Deterministic Task Suite)**:
   - Automated unit/integration tests and behavioral checks.
   - Evaluates elicitation format (R-EL), tool invocation bounds (R-HM), error recording (EV-1), and harness non-regression.
   - Run on every patch candidate.

2. **`replay/` (Historical Session Replay)**:
   - Excerpts of real session histories (`.jsonl`).
   - Asserts expected tool calls, error handling, and classification consistency without live LLM non-determinism.

3. **`holdout/` (Generalization Holdout)**:
   - Evaluation scenarios kept completely isolated from patch generation context.
   - Serves as the ultimate defense against overfitting.

## Task Format (`task.json` + `grade.ts` or executable test)

Each task directory contains:
- `task.json`:
  ```json
  {
    "id": "suite-el-01",
    "title": "Interview question format compliance",
    "category": "elicitation",
    "eval_type": "deterministic",
    "entrypoint": "grade.ts"
  }
  ```
- `grade.ts`: Headless script returning `{ pass: boolean, score: number, failure_class?: string }`.
