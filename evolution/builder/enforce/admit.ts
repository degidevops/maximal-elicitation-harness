import { readFileSync, appendFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type { CandidateProposal } from "../strategy/propose.ts";

export interface AdmissionAuditEntry {
  ts: string;
  candidate_id: string;
  target_layer: string;
  decision: "ADMIT" | "REJECT";
  reasons: string[];
}

export interface CapsConfig {
  caps: {
    per_cycle: {
      max_tokens: number;
      max_wall_time_minutes: number;
      max_candidate_patches: number;
      min_gap_minutes?: number;
    };
    daily?: {
      max_cycles: number;
    };
    weekly: {
      max_tokens: number;
      max_applied_patches: number;
    };
  };
}

export function loadCaps(root: string = process.cwd()): CapsConfig {
  const p = join(root, "evolution/constitution/caps.yaml");
  if (!existsSync(p)) {
    // Constitutional fallback defaults if missing
    return {
      caps: {
        per_cycle: { max_tokens: 500000, max_wall_time_minutes: 15, max_candidate_patches: 1, min_gap_minutes: 45 },
        daily: { max_cycles: 6 },
        weekly: { max_tokens: 1000000, max_applied_patches: 20 },
      },
    };
  }
  const raw = readFileSync(p, "utf-8");
  // Simple YAML scalar extractor to keep runner zero-dependency
  const extractNum = (key: string, def: number) => {
    const m = new RegExp(`${key}:\\s*(\\d+)`).exec(raw);
    return m ? parseInt(m[1], 10) : def;
  };

  return {
    caps: {
      per_cycle: {
        max_tokens: extractNum("max_tokens", 500000),
        max_wall_time_minutes: extractNum("max_wall_time_minutes", 15),
        max_candidate_patches: extractNum("max_candidate_patches", 1),
        min_gap_minutes: extractNum("min_gap_minutes", 45),
      },
      daily: {
        max_cycles: extractNum("max_cycles", 6),
      },
      weekly: {
        max_tokens: extractNum("max_tokens", 1000000),
        max_applied_patches: extractNum("max_applied_patches", 20),
      },
    },
  };
}

export function admitCandidate(
  candidate: CandidateProposal,
  cycleState: { patchesAttemptedThisCycle: number; patchesAppliedThisWeek: number },
  root: string = process.cwd()
): { admitted: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const caps = loadCaps(root);

  // 1. Caps check
  if (cycleState.patchesAttemptedThisCycle >= caps.caps.per_cycle.max_candidate_patches) {
    reasons.push(`Per-cycle patch cap exceeded: ${cycleState.patchesAttemptedThisCycle} >= ${caps.caps.per_cycle.max_candidate_patches}`);
  }
  if (cycleState.patchesAppliedThisWeek >= caps.caps.weekly.max_applied_patches) {
    reasons.push(`Weekly patch cap exceeded: ${cycleState.patchesAppliedThisWeek} >= ${caps.caps.weekly.max_applied_patches}`);
  }

  // 2. Layer boundary check: Agent/Builder can NEVER write to L1
  if (candidate.target_layer === "L1") {
    reasons.push("Agent/builder is constitutionally forbidden from mutating Layer 1 (L1 is owner-only)");
  }

  for (const ch of candidate.changes) {
    // Forbid touching L1 files
    if (ch.path.startsWith("evolution/constitution/") || ch.path.startsWith("evolution/builder/enforce/")) {
      reasons.push(`Direct modification of constitutional/enforcement file is forbidden: ${ch.path}`);
    }

    // L2 Add-Only rule: candidate cannot delete or modify files in evolution/bench/ (only create/add allowed)
    if (ch.path.startsWith("evolution/bench/") && ch.action !== "create") {
      reasons.push(`Layer 2 (bench) is add-only: modification or deletion forbidden on ${ch.path}`);
    }

    // Verify change stays within declared layer
    if (candidate.target_layer === "L3" && ch.path.startsWith("evolution/bench/")) {
      reasons.push(`L3 candidate declared changes inside L2 path: ${ch.path}`);
    }
  }

  const admitted = reasons.length === 0;

  // Audit trail append
  const auditPath = join(root, "evolution/reports/audit.jsonl");
  const auditDir = join(root, "evolution/reports");
  if (!existsSync(auditDir)) {
    mkdirSync(auditDir, { recursive: true });
  }

  const auditEntry: AdmissionAuditEntry = {
    ts: new Date().toISOString(),
    candidate_id: candidate.id,
    target_layer: candidate.target_layer,
    decision: admitted ? "ADMIT" : "REJECT",
    reasons: admitted ? ["Constitutional invariants satisfied"] : reasons,
  };

  try {
    appendFileSync(auditPath, JSON.stringify(auditEntry) + "\n", "utf-8");
  } catch {
    // non-fatal
  }

  return { admitted, reasons };
}
