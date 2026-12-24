import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";
import type { CandidateProposal } from "../strategy/propose.ts";
import type { GateDecision } from "./gate.ts";

export interface RegistryEntry {
  patch_id: string;
  applied_at: string;
  git_commit: string;
  trigger_signature: string;
  before_score: number;
  after_score: number;
  description: string;
}

export function updateLastKnownGood(entry: RegistryEntry, root: string = process.cwd()): void {
  const regPath = join(root, "evolution/reports/last-known-good.json");
  let list: RegistryEntry[] = [];
  if (existsSync(regPath)) {
    try {
      list = JSON.parse(readFileSync(regPath, "utf-8"));
    } catch {
      list = [];
    }
  }
  list.push(entry);
  writeFileSync(regPath, JSON.stringify(list, null, 2) + "\n", "utf-8");
}

export function applyPatchCommit(
  candidate: CandidateProposal,
  gateDecision: GateDecision,
  root: string = process.cwd()
): { success: boolean; commitHash?: string; error?: string } {
  try {
    // 1. Stage modified and created files
    for (const ch of candidate.changes) {
      if (ch.content !== undefined) {
        writeFileSync(join(root, ch.path), ch.content, "utf-8");
      }
      execSync(`git add "${ch.path}"`, { cwd: root, stdio: "ignore" });
    }

    // 2. Commit with structured evolution metadata
    const commitMsg = [
      `evolve(${candidate.target_layer.toLowerCase()}): apply patch ${candidate.id}`,
      "",
      `Trigger-Signature: ${candidate.trigger_signature}`,
      `Score-Before: ${gateDecision.before_score}`,
      `Score-After: ${gateDecision.after_score}`,
      `Candidate-Title: ${candidate.title}`,
      "",
      candidate.description,
    ].join("\n");

    execSync(`git commit -m "${commitMsg.replace(/"/g, '\\"')}"`, { cwd: root, stdio: "pipe" });
    const commitHash = execSync("git rev-parse HEAD", { cwd: root, encoding: "utf-8" }).trim();

    // 3. Update last-known-good registry
    updateLastKnownGood(
      {
        patch_id: candidate.id,
        applied_at: new Date().toISOString(),
        git_commit: commitHash,
        trigger_signature: candidate.trigger_signature,
        before_score: gateDecision.before_score,
        after_score: gateDecision.after_score,
        description: candidate.title,
      },
      root
    );

    return { success: true, commitHash };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
