import { existsSync, readFileSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { getPiAgentRoot } from "./deploy.ts";

export interface ArtifactUtilityRecord {
  artifact_id: string;
  type: "skill" | "extension";
  installed_at: string;
  last_used_at?: string;
  invocations: number;
  regressions_attributed: number;
  status: "active" | "decommissioned";
}

export interface PruneResult {
  pruned_count: number;
  decommissioned: string[];
  reasons: string[];
}

export function loadUtilityRegistry(registryPath?: string): ArtifactUtilityRecord[] {
  const p = registryPath ?? join(process.cwd(), "evolution", "reports", "utility-registry.json");
  if (!existsSync(p)) return [];
  try {
    return JSON.parse(readFileSync(p, "utf8")) as ArtifactUtilityRecord[];
  } catch {
    return [];
  }
}

export function saveUtilityRegistry(records: ArtifactUtilityRecord[], registryPath?: string): void {
  const p = registryPath ?? join(process.cwd(), "evolution", "reports", "utility-registry.json");
  const dir = join(p, "..");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(p, JSON.stringify(records, null, 2), "utf8");
}

/**
 * Pruning policy:
 * - If regressions_attributed >= maxRegressions (default 2), decommission immediately.
 * - If invocations === 0 and days_since_install > maxInactivityDays (default 30), decommission.
 */
export function pruneArtifacts(options: {
  registryPath?: string;
  piAgentRoot?: string;
  maxRegressions?: number;
  maxInactivityDays?: number;
  now?: Date;
} = {}): PruneResult {
  const registryPath = options.registryPath;
  const piAgentRoot = options.piAgentRoot ?? getPiAgentRoot();
  const maxRegressions = options.maxRegressions ?? 2;
  const maxInactivityDays = options.maxInactivityDays ?? 30;
  const now = options.now ?? new Date();

  const records = loadUtilityRegistry(registryPath);
  const decommissioned: string[] = [];
  const reasons: string[] = [];

  for (const r of records) {
    if (r.status === "decommissioned") continue;

    let shouldDecommission = false;
    let decommissionReason = "";

    // 1. Regression check
    if (r.regressions_attributed >= maxRegressions) {
      shouldDecommission = true;
      decommissionReason = `Attributed ${r.regressions_attributed} regressions (threshold: ${maxRegressions})`;
    } else if (r.invocations === 0) {
      // 2. Dead/unused artifact check
      const installedMs = new Date(r.installed_at).getTime();
      const ageDays = (now.getTime() - installedMs) / (1000 * 60 * 60 * 24);
      if (ageDays > maxInactivityDays) {
        shouldDecommission = true;
        decommissionReason = `Unused for ${Math.floor(ageDays)} days (threshold: ${maxInactivityDays} days)`;
      }
    }

    if (shouldDecommission) {
      r.status = "decommissioned";
      decommissioned.push(r.artifact_id);
      reasons.push(`${r.artifact_id}: ${decommissionReason}`);

      // Delete from ~/.pi/agent/skills/ or ~/.pi/agent/extensions/
      const subDir = r.type === "skill" ? "skills" : "extensions";
      const targetPath = join(piAgentRoot, subDir, r.artifact_id);
      if (existsSync(targetPath)) {
        try {
          rmSync(targetPath, { recursive: true, force: true });
        } catch {
          // non-fatal
        }
      }
    }
  }

  if (decommissioned.length > 0) {
    saveUtilityRegistry(records, registryPath);
  }

  return {
    pruned_count: decommissioned.length,
    decommissioned,
    reasons,
  };
}
