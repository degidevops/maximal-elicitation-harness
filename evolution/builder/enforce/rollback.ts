import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";
import type { RegistryEntry } from "./apply.ts";

export interface RollbackResult {
  rolled_back: boolean;
  target_commit?: string;
  reverted_patch_id?: string;
  reason?: string;
}

export function executeRollback(reason: string, root: string = process.cwd()): RollbackResult {
  const regPath = join(root, "evolution/reports/last-known-good.json");
  if (!existsSync(regPath)) {
    return { rolled_back: false, reason: "No last-known-good registry exists to revert to" };
  }

  let list: RegistryEntry[] = [];
  try {
    list = JSON.parse(readFileSync(regPath, "utf-8"));
  } catch {
    return { rolled_back: false, reason: "Corrupted last-known-good registry" };
  }

  if (list.length === 0) {
    return { rolled_back: false, reason: "Registry is empty; no applied patch available for rollback" };
  }

  const badEntry = list.pop()!;
  // Revert the bad commit
  try {
    execSync(`git revert --no-edit ${badEntry.git_commit}`, { cwd: root, stdio: "pipe" });
    const revertCommit = execSync("git rev-parse HEAD", { cwd: root, encoding: "utf-8" }).trim();

    // Update registry after successful revert
    writeFileSync(regPath, JSON.stringify(list, null, 2) + "\n", "utf-8");

    return {
      rolled_back: true,
      target_commit: revertCommit,
      reverted_patch_id: badEntry.patch_id,
      reason,
    };
  } catch (err: any) {
    return {
      rolled_back: false,
      reason: `git revert failed: ${err.message}`,
    };
  }
}
