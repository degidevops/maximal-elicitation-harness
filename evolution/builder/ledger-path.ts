import { join } from "node:path";
import { homedir } from "node:os";

/**
 * Resolves the ledger path for mcness.
 * Priority:
 * 1. MCNESS_LEDGER_PATH env var (if explicitly set)
 * 2. If MCNESS_LOCAL_LEDGER === "1", local repo path: <root>/evolution/ledger/signals.jsonl
 * 3. Default (global): ~/.mcness/signals.jsonl
 */
export function getLedgerPath(root: string = process.cwd()): string {
  if (process.env.MCNESS_LEDGER_PATH) {
    return process.env.MCNESS_LEDGER_PATH;
  }
  if (process.env.MCNESS_LOCAL_LEDGER === "1") {
    return join(root, "evolution", "ledger", "signals.jsonl");
  }
  return join(homedir(), ".mcness", "signals.jsonl");
}
