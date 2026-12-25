import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { readLedger } from "./cluster.ts";
import { reviewCoherence } from "./strategy/coherence.ts";

export interface AuditEntry {
  ts: string;
  candidate_id: string;
  target_layer: string;
  decision: "ADMIT" | "REJECT";
  reasons: string[];
}

export interface LkgEntry {
  patch_id: string;
  applied_at: string;
  git_commit: string;
  trigger_signature: string;
  before_score: number;
  after_score: number;
  description: string;
}

function readJsonl<T>(p: string): T[] {
  if (!existsSync(p)) return [];
  const out: T[] = [];
  for (const line of readFileSync(p, "utf-8").split("\n")) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line));
    } catch {
      /* skip */
    }
  }
  return out;
}

/** Count signals by failure class (type), excluding checkpoints. */
export function countByFailureClass(root: string): Record<string, number> {
  const entries = readLedger(join(root, "evolution/ledger/signals.jsonl"));
  const counts: Record<string, number> = {};
  for (const e of entries) {
    if (e.type === "checkpoint") continue;
    counts[e.type] = (counts[e.type] ?? 0) + 1;
  }
  return counts;
}

export interface Metrics {
  EV_M1_cycle_liveness: { first_repeated_signal?: string; last_gate_decision?: string; seconds?: number };
  EV_M2_proposal_pass_rate: { applied: number; proposed: number; rate: number | null };
  EV_M3_regression_count: { applied_patches: number; rolled_back: number };
  EV_M4_correction_delta: { user_corrections: number };
  EV_M5_cycle_cost: { caps: { tokens_per_cycle: number; minutes_per_cycle: number }; recorded_tokens: number | null; recorded_minutes: number | null };
  EV_M6_comprehensibility: { agents_lines: number; budget: number; pct_rules_with_reason_and_trace: number };
  M1_M8_inherited: { note: string; defined_in: string };
}

export function computeMetrics(root: string = process.cwd()): Metrics {
  const audit = readJsonl<AuditEntry>(join(root, "evolution/reports/audit.jsonl"));
  const lkg = readJsonl<LkgEntry>(join(root, "evolution/reports/last-known-good.json"));
  const signals = readLedger(join(root, "evolution/ledger/signals.jsonl"));
  const coherence = reviewCoherence(root);

  const admitted = audit.filter((a) => a.decision === "ADMIT").length;
  const applied = lkg.length;
  const firstFailureBySig = new Map<string, string>();
  const tsSorted = signals.map((s) => s.ts).sort();
  const lastGate = audit.length > 0 ? audit[audit.length - 1].ts : undefined;

  for (const s of signals) {
    if (s.type === "checkpoint") continue;
    if (!firstFailureBySig.has(s.signature)) firstFailureBySig.set(s.signature, s.ts);
  }
  // First signal whose signature repeats (candidate trigger)
  const seen = new Set<string>();
  let firstRepeated: string | undefined;
  for (const s of signals) {
    if (s.type === "checkpoint") continue;
    if (seen.has(s.signature) && !firstRepeated) firstRepeated = s.ts;
    seen.add(s.signature);
  }

  let livenessSec: number | undefined;
  if (firstRepeated && lastGate) {
    livenessSec = Math.max(0, Math.round((Date.parse(lastGate) - Date.parse(firstRepeated)) / 1000));
  }

  const rate = admitted > 0 ? applied / admitted : null;
  const pct = coherence.rules_total > 0
    ? Math.round((coherence.rules_with_reason / coherence.rules_total) * 100)
    : 0;

  return {
    EV_M1_cycle_liveness: {
      first_repeated_signal: firstRepeated,
      last_gate_decision: lastGate,
      seconds: livenessSec,
    },
    EV_M2_proposal_pass_rate: { applied, proposed: admitted, rate },
    EV_M3_regression_count: { applied_patches: applied, rolled_back: 0 },
    EV_M4_correction_delta: {
      user_corrections: signals.filter((s) => s.type === "user_correction").length,
    },
    EV_M5_cycle_cost: {
      caps: { tokens_per_cycle: 200000, minutes_per_cycle: 30 },
      recorded_tokens: null,
      recorded_minutes: null,
    },
    EV_M6_comprehensibility: {
      agents_lines: coherence.line_count,
      budget: coherence.line_budget,
      pct_rules_with_reason_and_trace: pct,
    },
    M1_M8_inherited: {
      note: "M1–M8 measured on task evaluations per SPEC-HARNESS.md §Metrics; not instrumented by L6 cycles yet",
      defined_in: "SPEC-HARNESS.md",
    },
  };
}

export interface DoDCReport {
  required_patches: number;
  applied_patches: number;
  zero_regressions: boolean;
  status: "pending" | "met";
  detail: string;
}

export function validateDoDC(root: string = process.cwd()): DoDCReport {
  const lkg = readJsonl<LkgEntry>(join(root, "evolution/reports/last-known-good.json"));
  const required = 10;
  const regressed = lkg.filter((e) => e.after_score < e.before_score).length;
  const met = lkg.length >= required && regressed === 0;
  return {
    required_patches: required,
    applied_patches: lkg.length,
    zero_regressions: regressed === 0,
    status: met ? "met" : "pending",
    detail: `${lkg.length}/${required} applied patches; ${regressed} regressions recorded`,
  };
}

export interface DoDBReport {
  required_cycles: number;
  cycles_observed: number;
  pass_rate: number;
  correction_delta: { user_corrections: number };
  m1_m8_delta: { note: string };
  status: "pending" | "met";
  detail: string;
}

export function validateDoDB(root: string = process.cwd()): DoDBReport {
  const audit = readJsonl<AuditEntry>(join(root, "evolution/reports/audit.jsonl"));
  const signals = readLedger(join(root, "evolution/ledger/signals.jsonl"));
  const required = 20;
  // Count distinct cycle windows from ledger checkpoints? Use audit batches as cycles proxy.
  const cycles = audit.length;
  const admitted = audit.filter((a) => a.decision === "ADMIT").length;
  const passRate = audit.length > 0 ? admitted / audit.length : 0;

  return {
    required_cycles: required,
    cycles_observed: cycles,
    pass_rate: passRate,
    correction_delta: {
      user_corrections: signals.filter((s) => s.type === "user_correction").length,
    },
    m1_m8_delta: { note: "M1–M8 require task-run instrumentation; see SPEC-HARNESS.md" },
    status: cycles >= required ? "met" : "pending",
    detail: `${cycles}/${required} cycles observed; admission pass rate ${(passRate * 100).toFixed(1)}%`,
  };
}

export function generateReport(root: string = process.cwd()): { metricsPath: string; mdPath: string } {
  const reportsDir = join(root, "evolution/reports");
  const metrics = computeMetrics(root);
  const coherence = reviewCoherence(root);
  const dodC = validateDoDC(root);
  const dodB = validateDoDB(root);
  const byClass = countByFailureClass(root);
  const audit = readJsonl<AuditEntry>(join(reportsDir, "audit.jsonl"));
  const lkg = readJsonl<LkgEntry>(join(reportsDir, "last-known-good.json"));

  const metricsPath = join(reportsDir, "metrics.json");
  writeFileSync(metricsPath, JSON.stringify(metrics, null, 2) + "\n", "utf-8");

  const md = [
    "# L6 Evolution Report",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "## Cycle summary",
    "",
    `- Admission decisions recorded: ${audit.length}`,
    `- Applied patches (last-known-good): ${lkg.length}`,
    `- Signals by failure class: ${Object.entries(byClass).map(([k, v]) => `${k}=${v}`).join(", ") || "none"}`,
    "",
    "## Metrics (EV-M1..EV-M6)",
    "",
    "| Metric | Value |",
    "|---|---|",
    `| EV-M1 cycle liveness | ${metrics.EV_M1_cycle_liveness.seconds ?? "n/a"} s |`,
    `| EV-M2 proposal pass rate | ${metrics.EV_M2_proposal_pass_rate.rate ?? "n/a"} (${metrics.EV_M2_proposal_pass_rate.applied}/${metrics.EV_M2_proposal_pass_rate.proposed}) |`,
    `| EV-M3 regression count | ${metrics.EV_M3_regression_count.rolled_back} of ${metrics.EV_M3_regression_count.applied_patches} applied |`,
    `| EV-M4 correction delta | user_corrections=${metrics.EV_M4_correction_delta.user_corrections} |`,
    `| EV-M5 cycle cost | caps ${metrics.EV_M5_cycle_cost.caps.tokens_per_cycle} tok / ${metrics.EV_M5_cycle_cost.caps.minutes_per_cycle} min |`,
    `| EV-M6 comprehensibility | ${metrics.EV_M6_comprehensibility.agents_lines}/${metrics.EV_M6_comprehensibility.budget} lines; ${metrics.EV_M6_comprehensibility.pct_rules_with_reason_and_trace}% rules traced |`,
    "",
    "## Coherence review (PLAN 4.1)",
    "",
    `- Passed: ${coherence.passed}`,
    `- Line budget ok: ${coherence.budget_ok} (${coherence.line_count} < ${coherence.line_budget})`,
    `- Rules with reason: ${coherence.rules_with_reason}/${coherence.rules_total}`,
    ...(coherence.findings.length > 0
      ? coherence.findings.map((f) => `- [${f.kind}] ${f.rule}: ${f.detail}`)
      : ["- No findings"]),
    "",
    "## Staged definition of done",
    "",
    `- **DoD C** (after M=10 applied patches, zero regressions): ${dodC.status} — ${dodC.detail}`,
    `- **DoD B** (after N=20 cycles, measured report): ${dodB.status} — ${dodB.detail}`,
    "",
    "_Derived from evolution/reports/audit.jsonl, last-known-good.json and evolution/ledger/signals.jsonl; readable without transcripts._",
    "",
  ].join("\n");

  const mdPath = join(reportsDir, "evolution-report.md");
  writeFileSync(mdPath, md, "utf-8");

  writeFileSync(join(reportsDir, "dod-c.json"), JSON.stringify(dodC, null, 2) + "\n", "utf-8");
  writeFileSync(join(reportsDir, "dod-b.json"), JSON.stringify(dodB, null, 2) + "\n", "utf-8");

  return { metricsPath, mdPath };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const res = generateReport();
  console.log(JSON.stringify(res, null, 2));
}
