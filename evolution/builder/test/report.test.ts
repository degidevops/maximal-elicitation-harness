import test from "node:test";
import assert from "node:assert/strict";
import { reviewCoherence } from "../strategy/coherence.ts";
import { computeMetrics, validateDoDC, validateDoDB, countByFailureClass } from "../report.ts";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("EV-4.1: coherence review passes on the real AGENTS.md (budget < 60, rules traced)", () => {
  const rep = reviewCoherence();
  assert.equal(rep.budget_ok, true);
  assert.ok(rep.line_count < 60, `AGENTS.md is ${rep.line_count} lines`);
  assert.ok(rep.rules_total > 0, "hard constraints detected");
  assert.equal(rep.rules_with_reason, rep.rules_total, "every rule has a Reason:");
  assert.equal(rep.passed, true, `findings: ${JSON.stringify(rep.findings)}`);
});

test("EV-4.1: coherence review flags an oversized AGENTS.md", () => {
  const dir = mkdtempSync(join(tmpdir(), "coh-"));
  const many = Array.from({ length: 70 }, (_, i) => `line ${i}`).join("\n");
  writeFileSync(join(dir, "AGENTS.md"), `## Hard constraints\n1. Rule — Reason: x\n## Decision log\n${many}\n`);
  const rep = reviewCoherence(dir);
  assert.equal(rep.budget_ok, false);
  assert.equal(rep.passed, false);
  assert.ok(rep.findings.some((f) => f.rule === "line-budget"));
});

test("EV-4.1: coherence review flags a rule without a Reason trace", () => {
  const dir = mkdtempSync(join(tmpdir(), "coh-"));
  writeFileSync(
    join(dir, "AGENTS.md"),
    "## Hard constraints\n1. Never do X.\n2. Rule B — Reason: because Y.\n## Decision log\n- 2026-12-24 — entry approved.\n"
  );
  const rep = reviewCoherence(dir);
  assert.equal(rep.rules_total, 2);
  assert.equal(rep.rules_with_reason, 1);
  assert.equal(rep.passed, false);
  assert.ok(rep.findings.some((f) => f.detail.includes("lacks a Reason")));
});

test("EV-4.3: metrics wiring exposes EV-M1..EV-M6 keys with numeric/defined values", () => {
  const m = computeMetrics();
  assert.ok("EV_M1_cycle_liveness" in m);
  assert.ok("EV_M2_proposal_pass_rate" in m);
  assert.ok("EV_M3_regression_count" in m);
  assert.ok("EV_M4_correction_delta" in m);
  assert.ok("EV_M5_cycle_cost" in m);
  assert.ok("EV_M6_comprehensibility" in m);
  assert.equal(typeof m.EV_M6_comprehensibility.agents_lines, "number");
  assert.equal(m.EV_M6_comprehensibility.budget, 60);
  assert.ok(m.EV_M6_comprehensibility.pct_rules_with_reason_and_trace >= 0);
});

test("EV-4.4/4.5: DoD C and DoD B validators report pending until thresholds met", () => {
  const c = validateDoDC();
  assert.equal(c.required_patches, 10);
  assert.ok(c.status === "pending" || c.status === "met");
  const b = validateDoDB();
  assert.equal(b.required_cycles, 20);
  assert.ok(b.status === "pending" || b.status === "met");
});

test("EV-4.2: failure-class counts exclude checkpoints", () => {
  const counts = countByFailureClass(process.cwd());
  assert.equal("checkpoint" in counts, false);
});
