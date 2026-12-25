import { spawnSync } from "node:child_process";
import type { CandidateProposal, FileChange } from "../strategy/propose.ts";

export interface ArtifactValidationResult {
  valid: boolean;
  reasons: string[];
}

/**
 * Validates Skill markdown frontmatter and structure.
 * Path pattern: evolution/artifacts/skills/<name>/SKILL.md or skills/<name>/SKILL.md
 */
export function validateSkillContent(content: string, path: string): { valid: boolean; reasons: string[] } {
  const reasons: string[] = [];

  // Must have YAML frontmatter demarcated by ---
  const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!frontmatterMatch) {
    reasons.push(`Skill ${path} missing YAML frontmatter (delimited by '---')`);
    return { valid: false, reasons };
  }

  const frontmatter = frontmatterMatch[1];
  // Check required fields: name and description
  const hasName = /^\s*name:\s*[^\s]/m.test(frontmatter);
  const hasDesc = /^\s*description:\s*[^\s]/m.test(frontmatter);

  if (!hasName) {
    reasons.push(`Skill ${path} frontmatter missing 'name' field`);
  }
  if (!hasDesc) {
    reasons.push(`Skill ${path} frontmatter missing 'description' field`);
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}

/**
 * Validates JavaScript/TypeScript syntax using node --check
 */
export function validateExtensionSyntax(content: string, path: string): { valid: boolean; reasons: string[] } {
  const reasons: string[] = [];

  // Use node --input-type=module --check via stdin
  const proc = spawnSync(process.execPath, ["--input-type=module", "--check"], {
    input: content,
    encoding: "utf8",
    timeout: 5000,
  });

  if (proc.status !== 0) {
    const errText = (proc.stderr || proc.stdout || "Syntax check failed").trim();
    reasons.push(`Extension ${path} has syntax error: ${errText.split("\n")[0]}`);
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}

/**
 * Validates all artifact changes in a candidate proposal before smoke test or benchmark.
 */
export function validateProposalArtifacts(candidate: CandidateProposal): ArtifactValidationResult {
  const reasons: string[] = [];

  for (const ch of candidate.changes) {
    if (ch.action === "delete") continue;
    const content = ch.content ?? "";

    // 1. Skill validation
    if (ch.path.includes("skills/") && ch.path.endsWith("SKILL.md")) {
      const res = validateSkillContent(content, ch.path);
      if (!res.valid) reasons.push(...res.reasons);
    }

    // 2. Extension syntax validation (JS/TS)
    if (
      (ch.path.includes("extensions/") || ch.path.endsWith(".ts") || ch.path.endsWith(".js")) &&
      ch.action !== "delete"
    ) {
      if (content) {
        const res = validateExtensionSyntax(content, ch.path);
        if (!res.valid) reasons.push(...res.reasons);
      }
    }

    // 3. Rule validation (AGENTS.md)
    if (ch.path === "AGENTS.md" && content) {
      const lines = content.split("\n").length;
      if (lines > 60) {
        reasons.push(`AGENTS.md line count (${lines}) exceeds constitutional budget of 60 lines`);
      }
    }
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}
