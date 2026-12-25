import test from "node:test";
import assert from "node:assert/strict";
import { validateSkillContent, validateExtensionSyntax, validateProposalArtifacts } from "../enforce/validate-artifact.ts";
import { runSmokeTest, type SmokeRunner } from "../enforce/smoke.ts";
import { evaluateGate } from "../enforce/gate.ts";
import type { CandidateProposal } from "../strategy/propose.ts";
import type { BenchRunSummary } from "../run-bench.ts";

const dummyBenchSummary: BenchRunSummary = {
  timestamp: new Date().toISOString(),
  git_ref: "HEAD",
  total_tasks: 5,
  passed_tasks: 5,
  pass_rate: 1.0,
  overall_score: 1.0,
  results: [
    { id: "task1", category: "suite", pass: true, score: 1.0 },
    { id: "task2", category: "suite", pass: true, score: 1.0 },
  ],
};

test("validateSkillContent: valid frontmatter passes", () => {
  const content = `---
name: my-skill
description: Solves common issues
---
# Instructions
Step 1...
`;
  const res = validateSkillContent(content, "evolution/artifacts/skills/my-skill/SKILL.md");
  assert.equal(res.valid, true);
  assert.equal(res.reasons.length, 0);
});

test("validateSkillContent: missing name or description fails", () => {
  const noName = `---
description: Solves common issues
---
`;
  assert.equal(validateSkillContent(noName, "SKILL.md").valid, false);

  const noDesc = `---
name: my-skill
---
`;
  assert.equal(validateSkillContent(noDesc, "SKILL.md").valid, false);

  const noFrontmatter = `# Title without frontmatter`;
  assert.equal(validateSkillContent(noFrontmatter, "SKILL.md").valid, false);
});

test("validateExtensionSyntax: valid JS passes and invalid syntax fails", () => {
  const valid = `export default function(pi) { pi.on("session_start", () => {}); }`;
  assert.equal(validateExtensionSyntax(valid, "ext.js").valid, true);

  const invalid = `export default function(pi) { if (unclosed`;
  assert.equal(validateExtensionSyntax(invalid, "ext.js").valid, false);
});

test("runSmokeTest: passes when candidate has no extensions", () => {
  const cand: CandidateProposal = {
    id: "cand-skill-1",
    target_layer: "L3",
    trigger_signature: "sig",
    title: "New Skill",
    description: "desc",
    changes: [
      {
        path: "evolution/artifacts/skills/helper/SKILL.md",
        action: "create",
        content: "---\nname: helper\ndescription: help\n---\n",
      },
    ],
    explanation: "exp",
  };
  const res = runSmokeTest(cand);
  assert.equal(res.passed, true);
});

test("runSmokeTest: Gate G3 simulation — rejects extension that crashes in sandbox", () => {
  const crashingExtCandidate: CandidateProposal = {
    id: "cand-ext-crash",
    target_layer: "L3",
    trigger_signature: "sig-crash",
    title: "Crashing Extension",
    description: "Crashes on load",
    changes: [
      {
        path: "evolution/artifacts/extensions/crash-ext/index.ts",
        action: "create",
        content: `throw new Error("Instant crash on load!");`,
      },
    ],
    explanation: "should be rejected",
  };

  const mockCrashingRunner: SmokeRunner = () => ({
    status: 1,
    stdout: "",
    stderr: "Error: Instant crash on load!",
  });

  const res = runSmokeTest(crashingExtCandidate, mockCrashingRunner);
  assert.equal(res.passed, false);
  assert.ok(res.reasons[0].includes("Smoke test failed for extension"));
});

test("evaluateGate: integrates artifact validation and smoke test", () => {
  const validCand: CandidateProposal = {
    id: "cand-ok",
    target_layer: "L3",
    trigger_signature: "sig",
    title: "Valid Skill",
    description: "ok",
    changes: [
      {
        path: "evolution/artifacts/skills/valid/SKILL.md",
        action: "create",
        content: "---\nname: valid\ndescription: valid desc\n---\nBody",
      },
    ],
    explanation: "ok",
  };

  const gateOk = evaluateGate(dummyBenchSummary, dummyBenchSummary, 0.0, validCand);
  assert.equal(gateOk.passed, true);

  const invalidCand: CandidateProposal = {
    id: "cand-bad",
    target_layer: "L3",
    trigger_signature: "sig",
    title: "Invalid Skill",
    description: "bad",
    changes: [
      {
        path: "evolution/artifacts/skills/bad/SKILL.md",
        action: "create",
        content: "No frontmatter",
      },
    ],
    explanation: "bad",
  };

  const gateBad = evaluateGate(dummyBenchSummary, dummyBenchSummary, 0.0, invalidCand);
  assert.equal(gateBad.passed, false);
  assert.ok(gateBad.reasons.some((r) => r.includes("missing YAML frontmatter")));
});
