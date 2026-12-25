import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import type { CandidateProposal, FileChange } from "../strategy/propose.ts";

export interface SmokeTestResult {
  passed: boolean;
  reasons: string[];
}

export type SmokeRunner = (cmd: string, args: string[], cwd: string, timeoutMs: number) => { status: number | null; stdout: string; stderr: string };

export const defaultSmokeRunner: SmokeRunner = (cmd: string, args: string[], cwd: string, timeoutMs: number) => {
  const res = spawnSync(cmd, args, {
    cwd,
    encoding: "utf8",
    timeout: timeoutMs,
  });
  return {
    status: res.status,
    stdout: res.stdout || "",
    stderr: res.stderr || "",
  };
};

/**
 * Runs an isolated sandboxed smoke test for a candidate proposal.
 * If the candidate modifies or creates an extension, spins up a sandbox and executes
 * `pi -p --extension <path> "ping"` to verify zero crash on loading.
 */
export function runSmokeTest(
  candidate: CandidateProposal,
  smokeRunner: SmokeRunner = defaultSmokeRunner
): SmokeTestResult {
  const reasons: string[] = [];
  const extensionChanges = candidate.changes.filter(
    (ch) => (ch.path.includes("extensions/") || ch.path.endsWith("index.ts")) && ch.action !== "delete" && ch.content
  );

  if (extensionChanges.length === 0) {
    // No extension changes to smoke test (e.g. pure skill or rule update)
    return { passed: true, reasons: ["No extension changes requiring sandbox smoke test"] };
  }

  const sandboxDir = mkdtempSync(join(tmpdir(), "mcness-smoke-"));

  try {
    for (const extChange of extensionChanges) {
      const targetPath = join(sandboxDir, extChange.path);
      mkdirSync(dirname(targetPath), { recursive: true });
      writeFileSync(targetPath, extChange.content!, "utf8");

      // Test loading extension with headless pi
      // Command: pi -p --extension <targetPath> "test"
      const res = smokeRunner("pi", ["-p", "--extension", targetPath, "test"], sandboxDir, 10000);

      if (res.status !== 0) {
        const errMsg = (res.stderr || res.stdout || `Process exited with status ${res.status}`).trim();
        reasons.push(`Smoke test failed for extension ${extChange.path}: ${errMsg.split("\n")[0]}`);
      }
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    reasons.push(`Sandbox smoke test exception: ${msg}`);
  } finally {
    try {
      rmSync(sandboxDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  }

  return {
    passed: reasons.length === 0,
    reasons: reasons.length === 0 ? ["All candidate extensions loaded with zero crash in sandbox"] : reasons,
  };
}
