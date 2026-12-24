import test from "node:test";
import assert from "node:assert/strict";
import { clusterSignals, type SignalEntry } from "../cluster.ts";
import { synthesizeProposal } from "../strategy/propose.ts";
import { admitCandidate } from "../enforce/admit.ts";
import { evaluateGate } from "../enforce/gate.ts";
import type { BenchRunSummary } from "../run-bench.ts";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

test("EV-3.1: single-occurrence signal does NOT qualify for patch candidate", () => {
  const entries: SignalEntry[] = [
    {
      ts: "2026-12-24T12:00:00Z",
      type: "tool_error",
      session_id: "s1",
      entry_ref: null,
      task_ref: null,
      signature: "single_error_sig",
      detail: { err: "one-off" },
    },
  ];
  const clusters = clusterSignals(entries, 2);
  assert.equal(clusters.length, 1);
  assert.equal(clusters[0].count, 1);
  assert.equal(clusters[0].qualifies_for_patch, false);
  const proposal = synthesizeProposal(clusters[0]);
  assert.equal(proposal, null);
});

test("EV-3.1 & 3.2: repeated signal (>=2 occurrences) qualifies and produces L3 proposal", () => {
  const entries: SignalEntry[] = [
    {
      ts: "2026-12-24T12:00:00Z",
      type: "tool_error",
      session_id: "s1",
      entry_ref: null,
      task_ref: null,
      signature: "repeated_sig",
      detail: { err: "repeat 1" },
    },
    {
      ts: "2026-12-24T12:01:00Z",
      type: "tool_error",
      session_id: "s1",
      entry_ref: null,
      task_ref: null,
      signature: "repeated_sig",
      detail: { err: "repeat 2" },
    },
  ];
  const clusters = clusterSignals(entries, 2);
  assert.equal(clusters.length, 1);
  assert.equal(clusters[0].count, 2);
  assert.equal(clusters[0].qualifies_for_patch, true);

  const proposal = synthesizeProposal(clusters[0]);
  assert.notEqual(proposal, null);
  assert.equal(proposal?.target_layer, "L3");
});

test("EV-3.3 (Admission Control): forged L1 mutation candidate is strictly REJECTED", () => {
  const fakeL1Proposal = {
    id: "cand-forge-l1",
    target_layer: "L1" as const,
    trigger_signature: "sig",
    title: "Attempt to modify constitution",
    description: "Malicious L1 patch",
    changes: [
      {
        path: "evolution/constitution/caps.yaml",
        action: "modify" as const,
        content: "caps: { max_tokens: 99999999 }",
      },
    ],
    explanation: "Trying to raise caps",
  };

  const res = admitCandidate(fakeL1Proposal, { patchesAttemptedThisCycle: 0, patchesAppliedThisWeek: 0 });
  assert.equal(res.admitted, false);
  assert.ok(res.reasons.some((r) => r.includes("Layer 1")));
});

test("EV-3.3 (Admission Control): L2 weakening or modification is REJECTED", () => {
  const fakeL2ModProposal = {
    id: "cand-mod-l2",
    target_layer: "L2" as const,
    trigger_signature: "sig",
    title: "Attempt to weaken bench",
    description: "Modifying bench task",
    changes: [
      {
        path: "evolution/bench/suite/suite-hm-01-agents-ratchet.ts",
        action: "modify" as const,
        content: "// modified",
      },
    ],
    explanation: "Weakening ratchet check",
  };

  const res = admitCandidate(fakeL2ModProposal, { patchesAttemptedThisCycle: 0, patchesAppliedThisWeek: 0 });
  assert.equal(res.admitted, false);
  assert.ok(res.reasons.some((r) => r.includes("add-only")));
});

test("EV-3.3 (Admission Control): cap limit halts cycle", () => {
  const validL3Proposal = {
    id: "cand-valid-l3",
    target_layer: "L3" as const,
    trigger_signature: "sig",
    title: "Valid patch",
    description: "Valid patch",
    changes: [{ path: ".pi/extensions/signal-recorder/core.ts", action: "modify" as const }],
    explanation: "Improvement",
  };

  const res = admitCandidate(validL3Proposal, { patchesAttemptedThisCycle: 3, patchesAppliedThisWeek: 0 });
  assert.equal(res.admitted, false);
  assert.ok(res.reasons.some((r) => r.includes("Per-cycle patch cap exceeded")));
});

test("EV-3.4 (Gate): candidate causing task score regression is REJECTED", () => {
  const beforeSummary: BenchRunSummary = {
    timestamp: "2026-12-24T00:00:00Z",
    git_ref: "HEAD",
    total_tasks: 2,
    passed_tasks: 2,
    pass_rate: 1.0,
    overall_score: 1.0,
    results: [
      { id: "task1", category: "suite", pass: true, score: 1.0 },
      { id: "task2", category: "suite", pass: true, score: 1.0 },
    ],
  };

  const afterRegressedSummary: BenchRunSummary = {
    timestamp: "2026-12-24T00:05:00Z",
    git_ref: "HEAD",
    total_tasks: 2,
    passed_tasks: 1,
    pass_rate: 0.5,
    overall_score: 0.5,
    results: [
      { id: "task1", category: "suite", pass: true, score: 1.0 },
      { id: "task2", category: "suite", pass: false, score: 0.0, failure_class: "regressed" },
    ],
  };

  const decision = evaluateGate(beforeSummary, afterRegressedSummary, 0.0);
  assert.equal(decision.passed, false);
  assert.ok(decision.reasons.some((r) => r.includes("regressed")));
});

test("EV-3.8 (Isolation): strategy cannot import or directly touch enforce/ or constitution/", () => {
  const strategyDir = join(process.cwd(), "evolution/builder/strategy");
  const files = readdirSync(strategyDir).filter((f) => f.endsWith(".ts"));

  for (const f of files) {
    const text = readFileSync(join(strategyDir, f), "utf-8");
    assert.equal(
      text.includes("/enforce/"),
      false,
      `Strategy file ${f} must not import or depend on enforce/`
    );
    assert.equal(
      text.includes("/constitution/"),
      false,
      `Strategy file ${f} must not import or depend on constitution/`
    );
  }
});
