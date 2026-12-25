import type { BenchRunSummary } from "../run-bench.ts";
import type { CandidateProposal } from "../strategy/propose.ts";
import { validateProposalArtifacts } from "./validate-artifact.ts";
import { runSmokeTest, type SmokeRunner } from "./smoke.ts";

export interface GateDecision {
  passed: boolean;
  reasons: string[];
  before_score: number;
  after_score: number;
}

export function evaluateGate(
  beforeSummary: BenchRunSummary,
  afterSummary: BenchRunSummary,
  noiseBand: number = 0.0,
  candidate?: CandidateProposal,
  smokeRunner?: SmokeRunner
): GateDecision {
  const reasons: string[] = [];

  // Criterion 0: Candidate artifact validation & smoke test (Gate G3)
  if (candidate) {
    const artifactValidation = validateProposalArtifacts(candidate);
    if (!artifactValidation.valid) {
      reasons.push(...artifactValidation.reasons);
    }

    const smokeResult = runSmokeTest(candidate, smokeRunner);
    if (!smokeResult.passed) {
      reasons.push(...smokeResult.reasons);
    }
  }

  // Criterion 1: Overall pass rate must not decrease
  if (afterSummary.pass_rate < beforeSummary.pass_rate) {
    reasons.push(`Pass rate decreased from ${beforeSummary.pass_rate} to ${afterSummary.pass_rate}`);
  }

  // Criterion 2: Overall score must not regress beyond the noise band
  const allowableFloor = beforeSummary.overall_score - noiseBand;
  if (afterSummary.overall_score < allowableFloor) {
    reasons.push(
      `Overall score regressed: after=${afterSummary.overall_score} < allowable_floor=${allowableFloor} (before=${beforeSummary.overall_score}, noiseBand=${noiseBand})`
    );
  }

  // Criterion 3: No individual task score must decrease
  const beforeTaskMap = new Map(beforeSummary.results.map((r) => [r.id, r.score]));
  for (const afterTask of afterSummary.results) {
    const prev = beforeTaskMap.get(afterTask.id);
    if (prev !== undefined && afterTask.score < prev - noiseBand) {
      reasons.push(`Individual task regressed: ${afterTask.id} dropped from ${prev} to ${afterTask.score}`);
    }
  }

  const passed = reasons.length === 0;

  return {
    passed,
    reasons: passed ? ["All benchmark metrics maintained or improved without regression"] : reasons,
    before_score: beforeSummary.overall_score,
    after_score: afterSummary.overall_score,
  };
}
