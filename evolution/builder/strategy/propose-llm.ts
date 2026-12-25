import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import type { SignalCluster } from "../cluster.ts";
import type { CandidateProposal } from "./propose.ts";
import type { ProposalSynthesizer } from "./synthesizer-interface.ts";
import { buildSynthesisPrompt } from "./prompt.ts";

export interface ModelsConfig {
  primary: string;
  fallbacks: string[];
  timeout_seconds?: number;
  max_retries?: number;
}

export function loadModelsConfig(root: string = process.cwd()): ModelsConfig {
  const p = join(root, "evolution", "constitution", "models.json");
  if (!existsSync(p)) {
    return {
      primary: "vsllm/gemini-4-carbon",
      fallbacks: ["anthropic/claude-3-5-sonnet", "openai/gpt-4o"],
      timeout_seconds: 90,
      max_retries: 2,
    };
  }
  try {
    return JSON.parse(readFileSync(p, "utf8")) as ModelsConfig;
  } catch {
    return {
      primary: "vsllm/gemini-4-carbon",
      fallbacks: [],
      timeout_seconds: 90,
      max_retries: 1,
    };
  }
}

/**
 * Extracts and parses JSON from raw LLM output even if surrounded by markdown codeblocks.
 */
export function extractProposalJson(raw: string): CandidateProposal | null {
  const trimmed = raw.trim();
  let jsonStr = trimmed;

  // Strip markdown code block if present
  const codeBlockMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (codeBlockMatch) {
    jsonStr = codeBlockMatch[1].trim();
  } else {
    // Find first '{' and last '}'
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      jsonStr = trimmed.slice(start, end + 1);
    }
  }

  try {
    const parsed = JSON.parse(jsonStr) as CandidateProposal;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof parsed.id === "string" &&
      parsed.target_layer === "L3" &&
      typeof parsed.trigger_signature === "string" &&
      typeof parsed.title === "string" &&
      Array.isArray(parsed.changes)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export type ExecRunner = (model: string, prompt: string, timeoutMs: number) => string;

/**
 * Default exec runner using headless `pi -p --model <model> <prompt>`
 */
export const defaultPiExecRunner: ExecRunner = (model: string, prompt: string, timeoutMs: number): string => {
  return execFileSync(
    "pi",
    ["-p", "--model", model, "--no-extensions", prompt],
    {
      encoding: "utf8",
      timeout: timeoutMs,
      maxBuffer: 4 * 1024 * 1024,
    }
  );
};

export class HeadlessPiSynthesizer implements ProposalSynthesizer {
  public readonly name = "headless-pi-synthesizer";
  private readonly config: ModelsConfig;
  private readonly execRunner: ExecRunner;

  constructor(config?: ModelsConfig, execRunner: ExecRunner = defaultPiExecRunner) {
    this.config = config ?? loadModelsConfig();
    this.execRunner = execRunner;
  }

  async synthesize(cluster: SignalCluster, context?: Record<string, unknown>): Promise<CandidateProposal | null> {
    if (!cluster.qualifies_for_patch) {
      return null;
    }

    const prompt = buildSynthesisPrompt(cluster, context);
    const candidateModels = [this.config.primary, ...(this.config.fallbacks ?? [])];
    const timeoutMs = (this.config.timeout_seconds ?? 90) * 1000;

    for (const model of candidateModels) {
      try {
        const rawOutput = this.execRunner(model, prompt, timeoutMs);
        const candidate = extractProposalJson(rawOutput);
        if (candidate) {
          // Normalize trigger signature to ensure exact match
          candidate.trigger_signature = cluster.signature;
          return candidate;
        }
      } catch (err) {
        // Fallback to next candidate model on execution error / timeout
        continue;
      }
    }

    return null;
  }
}
