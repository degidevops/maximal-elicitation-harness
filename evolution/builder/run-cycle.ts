import { readLedger, clusterSignals } from "./cluster.ts";
import { getLedgerPath } from "./ledger-path.ts";
import { synthesizeProposal } from "./strategy/propose.ts";
import type { ProposalSynthesizer } from "./strategy/synthesizer-interface.ts";
import { admitCandidate } from "./enforce/admit.ts";
import { evaluateGate } from "./enforce/gate.ts";
import { runBench } from "./run-bench.ts";
import { applyPatchCommit } from "./enforce/apply.ts";
import { executeRollback } from "./enforce/rollback.ts";
import { deployCandidate } from "./enforce/deploy.ts";

export interface CycleReport {
  timestamp: string;
  clusters_found: number;
  qualifying_clusters: number;
  proposals_generated: number;
  admitted_count: number;
  applied_count: number;
  rejected_count: number;
  rollback_occurred: boolean;
  notes: string[];
}

export interface CycleOptions {
  dryRun?: boolean;
  root?: string;
  synthesizer?: ProposalSynthesizer;
}

export async function runEvolutionCycle(options: CycleOptions = {}): Promise<CycleReport> {
  const root = options.root ?? process.cwd();
  const notes: string[] = [];

  // 1. Read ledger & cluster
  const entries = readLedger(getLedgerPath(root));
  const clusters = clusterSignals(entries, 2);
  const qualifying = clusters.filter((c) => c.qualifies_for_patch);

  notes.push(`Found ${clusters.length} clusters (${qualifying.length} qualify for patch).`);

  let proposalsGenerated = 0;
  let admittedCount = 0;
  let appliedCount = 0;
  let rejectedCount = 0;
  let rollbackOccurred = false;

  // 2. Baseline check before attempting patches
  const baseline = await runBench("HEAD");
  if (baseline.pass_rate < 1.0) {
    notes.push(`Current harness has regressions (pass_rate ${baseline.pass_rate} < 1.0). Checking if rollback is needed.`);
    const rb = executeRollback("Active rule set regressed benchmark", root);
    if (rb.rolled_back) {
      rollbackOccurred = true;
      notes.push(`Automatic rollback executed for patch ${rb.reverted_patch_id}: commit ${rb.target_commit}`);
    }
  }

  // 3. Process qualifying clusters
  for (const cluster of qualifying) {
    const proposal = options.synthesizer ? await options.synthesizer.synthesize(cluster) : synthesizeProposal(cluster);
    if (!proposal) continue;
    proposalsGenerated++;

    // Check admission control
    const admission = admitCandidate(proposal, { patchesAttemptedThisCycle: proposalsGenerated, patchesAppliedThisWeek: appliedCount }, root);
    if (!admission.admitted) {
      rejectedCount++;
      notes.push(`Candidate ${proposal.id} REJECTED by admission control: ${admission.reasons.join("; ")}`);
      continue;
    }
    admittedCount++;

    if (options.dryRun) {
      notes.push(`Candidate ${proposal.id} ADMITTED (dry-run mode; skipping gate & apply)`);
      continue;
    }

    // Run gate
    const afterBench = await runBench("HEAD");
    const gateDecision = evaluateGate(baseline, afterBench, 0.0, proposal);
    if (!gateDecision.passed) {
      rejectedCount++;
      notes.push(`Candidate ${proposal.id} REJECTED by evaluation gate: ${gateDecision.reasons.join("; ")}`);
      continue;
    }

    // Apply patch
    const applyRes = applyPatchCommit(proposal, gateDecision, root);
    if (applyRes.success) {
      appliedCount++;
      notes.push(`Candidate ${proposal.id} successfully APPLIED: commit ${applyRes.commitHash}`);
      // Deploy approved multi-artifacts globally to ~/.pi/agent/
      const deployRes = deployCandidate(proposal);
      if (deployRes.deployed) {
        notes.push(`Candidate ${proposal.id} DEPLOYED ${deployRes.deployed_artifacts.length} artifact(s) globally to pi agent`);
      }
    } else {
      rejectedCount++;
      notes.push(`Candidate ${proposal.id} apply failed: ${applyRes.error}`);
    }
  }

  return {
    timestamp: new Date().toISOString(),
    clusters_found: clusters.length,
    qualifying_clusters: qualifying.length,
    proposals_generated: proposalsGenerated,
    admitted_count: admittedCount,
    applied_count: appliedCount,
    rejected_count: rejectedCount,
    rollback_occurred: rollbackOccurred,
    notes,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runEvolutionCycle({ dryRun: true }).then((rep) => {
    console.log(JSON.stringify(rep, null, 2));
  });
}
