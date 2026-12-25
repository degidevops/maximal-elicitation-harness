import { existsSync, mkdirSync, cpSync, writeFileSync, appendFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import type { CandidateProposal } from "../strategy/propose.ts";

export interface DeployResult {
  deployed: boolean;
  deployed_artifacts: Array<{ type: "skill" | "extension" | "rule"; path: string; target: string }>;
  notification_file?: string;
  reasons: string[];
}

/**
 * Resolves the destination root for global pi agent artifacts.
 * Defaults to ~/.pi/agent, but overridable for testing via MCNESS_PI_AGENT_ROOT.
 */
export function getPiAgentRoot(): string {
  if (process.env.MCNESS_PI_AGENT_ROOT) {
    return process.env.MCNESS_PI_AGENT_ROOT;
  }
  return join(homedir(), ".pi", "agent");
}

/**
 * Writes a non-blocking notification into ~/.mcness/notifications.jsonl
 * which live sessions and extensions can read without blocking the user.
 */
export function broadcastNotification(notice: { type: string; title: string; details: string; patch_id?: string }): string {
  const notifyDir = process.env.MCNESS_HOME ? join(process.env.MCNESS_HOME, ".mcness") : join(homedir(), ".mcness");
  if (!existsSync(notifyDir)) {
    mkdirSync(notifyDir, { recursive: true });
  }
  const notifyFile = join(notifyDir, "notifications.jsonl");
  const entry = {
    ts: new Date().toISOString(),
    ...notice,
  };
  appendFileSync(notifyFile, JSON.stringify(entry) + "\n", "utf8");
  return notifyFile;
}

/**
 * Deploys approved candidate changes from mcness repository into the global ~/.pi/agent/ directory.
 * - Skills: evolution/artifacts/skills/<name> -> ~/.pi/agent/skills/<name>
 * - Extensions: evolution/artifacts/extensions/<name> -> ~/.pi/agent/extensions/<name>
 */
export function deployCandidate(
  candidate: CandidateProposal,
  piAgentRoot: string = getPiAgentRoot()
): DeployResult {
  const deployedArtifacts: Array<{ type: "skill" | "extension" | "rule"; path: string; target: string }> = [];
  const reasons: string[] = [];

  for (const change of candidate.changes) {
    if (change.action === "delete") continue;

    // 1. Skill deployment
    // e.g. evolution/artifacts/skills/auto-test/SKILL.md or skills/auto-test/SKILL.md
    const skillMatch = change.path.match(/(?:evolution\/artifacts\/)?skills\/([^/]+)/);
    if (skillMatch && change.path.endsWith("SKILL.md")) {
      const skillName = skillMatch[1];
      const targetSkillDir = join(piAgentRoot, "skills", skillName);
      const targetSkillFile = join(targetSkillDir, "SKILL.md");

      try {
        mkdirSync(targetSkillDir, { recursive: true });
        if (change.content !== undefined) {
          writeFileSync(targetSkillFile, change.content, "utf8");
        } else if (existsSync(change.path)) {
          cpSync(change.path, targetSkillFile);
        }
        deployedArtifacts.push({ type: "skill", path: change.path, target: targetSkillFile });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        reasons.push(`Failed to deploy skill ${skillName}: ${msg}`);
      }
      continue;
    }

    // 2. Extension deployment
    // e.g. evolution/artifacts/extensions/auto-guard/index.ts or extensions/auto-guard/index.ts
    const extMatch = change.path.match(/(?:evolution\/artifacts\/)?extensions\/([^/]+)/);
    if (extMatch) {
      const extName = extMatch[1];
      const targetExtDir = join(piAgentRoot, "extensions", extName);
      const fileName = change.path.split("/").pop() || "index.ts";
      const targetExtFile = join(targetExtDir, fileName);

      try {
        mkdirSync(targetExtDir, { recursive: true });
        if (change.content !== undefined) {
          writeFileSync(targetExtFile, change.content, "utf8");
        } else if (existsSync(change.path)) {
          cpSync(change.path, targetExtFile);
        }
        deployedArtifacts.push({ type: "extension", path: change.path, target: targetExtFile });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        reasons.push(`Failed to deploy extension ${extName}: ${msg}`);
      }
      continue;
    }

    // 3. Rule deployment (AGENTS.md stays repo-local in mcness git, but can notify)
    if (change.path === "AGENTS.md") {
      deployedArtifacts.push({ type: "rule", path: change.path, target: "mcness/AGENTS.md" });
    }
  }

  // If any artifacts deployed, broadcast notification for active sessions
  let notifyPath: string | undefined;
  if (deployedArtifacts.length > 0) {
    notifyPath = broadcastNotification({
      type: "artifact_deployed",
      title: `Evolved Artifact Deployed: ${candidate.title}`,
      details: `Deployed ${deployedArtifacts.length} artifact(s) for signature ${candidate.trigger_signature}`,
      patch_id: candidate.id,
    });
  }

  return {
    deployed: reasons.length === 0 && deployedArtifacts.length > 0,
    deployed_artifacts: deployedArtifacts,
    notification_file: notifyPath,
    reasons,
  };
}
