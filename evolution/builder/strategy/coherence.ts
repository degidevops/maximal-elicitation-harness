import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export interface CoherenceFinding {
  kind: "ok" | "flag";
  rule: string;
  detail: string;
}

export interface CoherenceReport {
  line_count: number;
  line_budget: number;
  budget_ok: boolean;
  rules_total: number;
  rules_with_reason: number;
  rules_with_trace: number;
  findings: CoherenceFinding[];
  passed: boolean;
}

const LINE_BUDGET = 60;

/**
 * Periodic coherence review (PLAN 4.1). Strategy-side (L3), gated.
 * Checks: AGENTS.md line budget, every hard constraint carries a reason,
 * every decision-log entry carries a date + source trace, no duplicate entries.
 */
export function reviewCoherence(root: string = process.cwd()): CoherenceReport {
  const agentsPath = join(root, "AGENTS.md");
  const findings: CoherenceFinding[] = [];

  if (!existsSync(agentsPath)) {
    return {
      line_count: 0,
      line_budget: LINE_BUDGET,
      budget_ok: false,
      rules_total: 0,
      rules_with_reason: 0,
      rules_with_trace: 0,
      findings: [{ kind: "flag", rule: "AGENTS.md", detail: "AGENTS.md is missing" }],
      passed: false,
    };
  }

  const raw = readFileSync(agentsPath, "utf-8");
  const lines = raw.split("\n");
  // Trailing newline does not count as a content line
  const lineCount = lines[lines.length - 1] === "" ? lines.length - 1 : lines.length;
  const budgetOk = lineCount < LINE_BUDGET;

  if (!budgetOk) {
    findings.push({
      kind: "flag",
      rule: "line-budget",
      detail: `AGENTS.md has ${lineCount} lines; budget is < ${LINE_BUDGET}`,
    });
  }

  // Collect hard-constraint rules: numbered lines under "Hard constraints"
  const constraintsStart = lines.findIndex((l) => /^##\s+Hard constraints/i.test(l));
  let rulesTotal = 0;
  let rulesWithReason = 0;
  let rulesWithTrace = 0;

  if (constraintsStart === -1) {
    findings.push({
      kind: "flag",
      rule: "hard-constraints-section",
      detail: "No '## Hard constraints' section found in AGENTS.md",
    });
  } else {
    for (let i = constraintsStart + 1; i < lines.length; i++) {
      const line = lines[i];
      if (/^##\s+/.test(line)) break;
      const m = /^\s*\d+\.\s+(.*)$/.exec(line);
      if (!m) continue;
      rulesTotal++;
      const body = m[1];
      if (/reason\s*:/i.test(body)) {
        rulesWithReason++;
      } else {
        findings.push({
          kind: "flag",
          rule: `rule-${rulesTotal}`,
          detail: `Rule lacks a Reason: trace — "${body.slice(0, 60)}"`,
        });
      }
      if (/reason\s*:/i.test(body)) rulesWithTrace++;
    }
  }

  // Decision log checks: every entry must start with a date and cite a source
  const decisionStart = lines.findIndex((l) => /^##\s+Decision log/i.test(l));
  const seenEntries = new Set<string>();
  if (decisionStart !== -1) {
    for (let i = decisionStart + 1; i < lines.length; i++) {
      const line = lines[i];
      if (/^##\s+/.test(line)) break;
      if (!/^\s*-\s+/.test(line)) continue;
      const body = line.replace(/^\s*-\s+/, "").trim();
      if (!/^\d{4}-\d{2}-\d{2}/.test(body)) {
        findings.push({
          kind: "flag",
          rule: "decision-log",
          detail: `Decision entry lacks a date prefix — "${body.slice(0, 60)}"`,
        });
      }
      if (!/(source|delivered|approved|EV-\d)/i.test(body)) {
        findings.push({
          kind: "flag",
          rule: "decision-log",
          detail: `Decision entry lacks a trace (source/delivered/approved/EV-n) — "${body.slice(0, 60)}"`,
        });
      }
      const key = body.slice(0, 80);
      if (seenEntries.has(key)) {
        findings.push({
          kind: "flag",
          rule: "decision-log",
          detail: `Duplicate decision entry — "${body.slice(0, 60)}"`,
        });
      }
      seenEntries.add(key);
    }
  }

  const passed = budgetOk && rulesTotal > 0 && rulesWithReason === rulesTotal && findings.every((f) => f.kind === "ok");

  return {
    line_count: lineCount,
    line_budget: LINE_BUDGET,
    budget_ok: budgetOk,
    rules_total: rulesTotal,
    rules_with_reason: rulesWithReason,
    rules_with_trace: rulesWithTrace,
    findings,
    passed,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rep = reviewCoherence();
  console.log(JSON.stringify(rep, null, 2));
  if (!rep.passed) process.exit(1);
}
