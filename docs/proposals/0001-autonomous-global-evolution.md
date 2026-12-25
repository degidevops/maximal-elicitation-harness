# PROPOSAL-001: Autonomous Global Multi-Artifact Evolution Pipeline

- **Author**: mcness Core Team
- **Created**: 2026-12-25
- **Status**: Accepted
- **Target Release**: mcness v2.0.0

---

## 1. Executive Summary

Transform the existing local heuristic mcness harness into a global, autonomous, LLM-powered environment evolution engine. The engine operates transparently across all coding sessions on the developer's machine, analyzes clustered failure patterns with an LLM via headless CLI sessions with fallback routing, synthesizes multi-format solutions (Rules, Skills, Extensions), and verifies them in sandboxed smoke tests before deploying them to the global pi agent environment.

---

## 2. Motivation & Problem Statement

Currently, mcness v1:
- Records signals only when `pi` is started inside `/data/data/com.termux/files/home/project/harness`. Real coding happens across various workspaces on the machine.
- Generates proposals using hardcoded regex templates (`strategy/propose.ts`). When facing novel errors or repetitive complex workflows, it cannot invent appropriate domain solutions.
- Only modifies `AGENTS.md` and basic configs. It cannot generate interactive procedural skills (`SKILL.md`) or programmatic extensions (`index.ts`) that fundamentally expand the agent's capabilities.

---

## 3. Technical Design

```
[ In-Band: Any Terminal Project Directory ]
 Session Start ──► Global Signal Recorder (.pi/extensions/signal-recorder/)
                           │
                           ▼ (Append only)
               ~/.mcness/signals.jsonl
                           │
[ Out-of-Band: mcness Central Repository ]
 Watcher Daemon (watch.ts) ──► Idle (15m) / Turns (20) / Fallback (6h)
                           │
                           ▼ (Anti-storm min-gap: 45m)
 Pipeline Run (run-cycle.ts)
   ├── 1. Cluster Signals (cluster.ts) [threshold >= 2 occurrences]
   ├── 2. LLM Synthesis (strategy/propose-llm.ts)
   │        Via `pi -p` Headless + Model Routing (primary -> fallbacks)
   │        Generates: AGENTS.md rule | Skill | Extension
   ├── 3. L1 Admission Control (enforce/admit.ts)
   │        Validates L1/L2 boundaries, daily caps, structure templates
   ├── 4. Evaluation Gate (enforce/gate.ts)
   │        Suite/Replay/Holdout Benchmarks + Isolated Pi Smoke Test
   ├── 5. Atomic Apply (enforce/apply.ts)
   │        Git commit with metadata in mcness repository
   └── 6. Global Deployer (enforce/deploy.ts)
            Copies approved artifacts to ~/.pi/agent/skills/ & extensions/
            Emits non-intrusive broadcast notification
```

---

## 4. Synthesis Contract (`propose-llm.ts`)

The LLM synthesizer receives:
1. Trigger signature and summary of clustered failure events.
2. Context diff of relevant files or recent error output excerpts.
3. Catalog of existing rules, skills, and extensions to prevent duplication.

The LLM must return a structured JSON proposal matching schema:
```json
{
  "artifact_type": "rule" | "skill" | "extension",
  "name": "descriptive-kebab-name",
  "title": "Clear description of the fix",
  "explanation": "Why this artifact solves the failure root cause",
  "files": [
    {
      "path": "relative/path/in/mcness",
      "action": "create" | "modify",
      "content": "Full file content"
    }
  ]
}
```

---

## 5. Artifact Delivery Targets

| Type | mcness Repository Source | Global Target Destination | Verification Method |
|---|---|---|---|
| **Rule** | `AGENTS.md` | In-repo only (or global prompt) | Line count $\le 60$, Reason clause present |
| **Skill** | `evolution/artifacts/skills/<name>/SKILL.md` | `~/.pi/agent/skills/<name>/SKILL.md` | Frontmatter validation, markdown lint |
| **Extension** | `evolution/artifacts/extensions/<name>/index.ts` | `~/.pi/agent/extensions/<name>/index.ts` | `node --check` + sandboxed `pi -p` smoke test |

---

## 6. Model Routing & Protective Limits

- **Config Path**: `evolution/constitution/models.json`
  ```json
  {
    "primary": "vsllm/gemini-4-carbon",
    "fallbacks": ["openrouter/anthropic/claude-3.5-sonnet", "openrouter/openai/gpt-4o-mini"]
  }
  ```
- **Cycle Time Limit**: 15 minutes hard timeout per cycle execution.
- **Cycle Interval**: Minimum 45 minutes between autonomous reflection cycles.
- **Patches Applied**: Maximum 1 patch per cycle; maximum 6 applied patches per 24-hour window.
- **Watchdog Token Cap**: 500k tokens per cycle ceiling to terminate runaway processes without truncation.
