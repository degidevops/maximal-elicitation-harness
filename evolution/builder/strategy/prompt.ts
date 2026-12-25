import type { SignalCluster } from "../cluster.ts";

export function buildSynthesisPrompt(cluster: SignalCluster, context?: Record<string, unknown>): string {
  return `You are the autonomous strategy component (L3) of mcness, an evolution harness for coding agents.
Your task is to analyze a repeated failure signature recorded in the system ledger and propose a precise, minimal L3 mitigation.

### Failure Cluster Details:
- Signature: ${cluster.signature}
- Type: ${cluster.type}
- Count: ${cluster.count}
- First Seen: ${cluster.first_seen}
- Last Seen: ${cluster.last_seen}
- Samples / Detail:
${JSON.stringify(cluster.samples.slice(0, 3), null, 2)}

${context ? `### Additional Context:\n${JSON.stringify(context, null, 2)}\n` : ""}

### Rules & Constraints:
1. Target layer MUST be "L3". You are strictly FORBIDDEN from modifying L1 (constitution, enforce) or L2 (bench anchors).
2. The proposal can target:
   - Rule updates (AGENTS.md, keeping it under 60 lines with Reason traces).
   - A skill file (e.g. evolution/artifacts/skills/<name>/SKILL.md).
   - An extension file (e.g. evolution/artifacts/extensions/<name>/index.ts or .pi/extensions/signal-recorder/).
3. Output MUST be valid JSON and NOTHING ELSE (no markdown wrap, no conversational prose, no thinking outside json).

### Output Schema:
{
  "id": "cand-<signature>-<uniqueId>",
  "target_layer": "L3",
  "trigger_signature": "${cluster.signature}",
  "title": "Short title describing mitigation",
  "description": "Clear explanation of the mitigation",
  "changes": [
    {
      "path": "path/to/target/file",
      "action": "modify" | "create" | "delete",
      "content": "Full content if create, or replacement content",
      "diff": "Optional diff or patch notes"
    }
  ],
  "explanation": "Why this change solves the failure without regressions"
}
`;
}
