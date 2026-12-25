import type { SignalCluster } from "../cluster.ts";
import type { CandidateProposal } from "./propose.ts";

export interface ProposalSynthesizer {
  name: string;
  synthesize(cluster: SignalCluster, context?: Record<string, unknown>): Promise<CandidateProposal | null>;
}
