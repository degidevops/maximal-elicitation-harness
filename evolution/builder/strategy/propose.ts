import type { SignalCluster } from "../cluster.ts";

export type TargetLayer = "L1" | "L2" | "L3";

export interface FileChange {
  path: string;
  action: "modify" | "create" | "delete";
  content?: string;
  diff?: string;
}

export interface CandidateProposal {
  id: string;
  target_layer: TargetLayer;
  trigger_signature: string;
  title: string;
  description: string;
  changes: FileChange[];
  explanation: string;
}

export function synthesizeProposal(cluster: SignalCluster): CandidateProposal | null {
  if (!cluster.qualifies_for_patch) {
    return null;
  }

  // Strategy L3 heuristics:
  // If the failure is a failed_check or tool_error on build/test or commands,
  // propose an L3 extension improvement or rule clarification.
  const id = `cand-${cluster.signature}-${Date.now().toString(36)}`;

  return {
    id,
    target_layer: "L3",
    trigger_signature: cluster.signature,
    title: `Mitigate repeated ${cluster.type} (signature ${cluster.signature})`,
    description: `Auto-generated proposal for cluster ${cluster.signature} with ${cluster.count} occurrences.`,
    changes: [
      {
        path: ".pi/extensions/signal-recorder/core.ts",
        action: "modify",
        diff: `// Suggested mitigation for signature ${cluster.signature}`,
      },
    ],
    explanation: `Cluster ${cluster.signature} hit threshold ${cluster.count} >= 2. Proposing targeted L3 patch.`,
  };
}
