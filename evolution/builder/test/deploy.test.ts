import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { deployCandidate } from "../enforce/deploy.ts";
import { pruneArtifacts, saveUtilityRegistry, loadUtilityRegistry, type ArtifactUtilityRecord } from "../enforce/prune.ts";
import type { CandidateProposal } from "../strategy/propose.ts";

test("deployCandidate: Gate G4 simulation — deploys skills and extensions to global piAgentRoot", () => {
  const mockPiAgentRoot = mkdtempSync(join(tmpdir(), "pi-agent-root-"));
  const mockHome = mkdtempSync(join(tmpdir(), "mcness-home-"));
  const prevHome = process.env.MCNESS_HOME;
  process.env.MCNESS_HOME = mockHome;

  try {
    const candidate: CandidateProposal = {
      id: "cand-deploy-1",
      target_layer: "L3",
      trigger_signature: "sig-deploy",
      title: "Deploy Skill & Extension",
      description: "Deploys multi-artifacts globally",
      changes: [
        {
          path: "evolution/artifacts/skills/auto-explain/SKILL.md",
          action: "create",
          content: "---\nname: auto-explain\ndescription: Explains errors\n---\n# Explainer\n",
        },
        {
          path: "evolution/artifacts/extensions/auto-guard/index.ts",
          action: "create",
          content: "export default function(pi) {}",
        },
      ],
      explanation: "Valid multi-artifact",
    };

    const result = deployCandidate(candidate, mockPiAgentRoot);
    assert.equal(result.deployed, true);
    assert.equal(result.deployed_artifacts.length, 2);

    // Gate G4 verification: Skill exists in mock ~/.pi/agent/skills/auto-explain/SKILL.md
    const targetSkill = join(mockPiAgentRoot, "skills", "auto-explain", "SKILL.md");
    assert.ok(existsSync(targetSkill));
    assert.ok(readFileSync(targetSkill, "utf8").includes("name: auto-explain"));

    // Extension exists in mock ~/.pi/agent/extensions/auto-guard/index.ts
    const targetExt = join(mockPiAgentRoot, "extensions", "auto-guard", "index.ts");
    assert.ok(existsSync(targetExt));

    // Notification broadcast was written
    assert.ok(result.notification_file);
    assert.ok(existsSync(result.notification_file!));
    const notifContent = readFileSync(result.notification_file!, "utf8");
    assert.ok(notifContent.includes("Evolved Artifact Deployed: Deploy Skill & Extension"));
  } finally {
    if (prevHome !== undefined) process.env.MCNESS_HOME = prevHome;
    else delete process.env.MCNESS_HOME;
  }
});

test("pruneArtifacts: decommissions artifacts with high regressions or long inactivity", () => {
  const mockPiAgentRoot = mkdtempSync(join(tmpdir(), "pi-prune-root-"));
  const registryPath = join(mockPiAgentRoot, "utility-registry.json");

  // Setup deployed dummy artifacts
  const mockSkillDir = join(mockPiAgentRoot, "skills", "faulty-skill");
  const mockExtDir = join(mockPiAgentRoot, "extensions", "stale-ext");
  mkdirSync(mockSkillDir, { recursive: true });
  mkdirSync(mockExtDir, { recursive: true });

  const initialRecords: ArtifactUtilityRecord[] = [
    {
      artifact_id: "faulty-skill",
      type: "skill",
      installed_at: new Date().toISOString(),
      invocations: 5,
      regressions_attributed: 3, // >= 2 threshold -> prune
      status: "active",
    },
    {
      artifact_id: "stale-ext",
      type: "extension",
      installed_at: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(), // 40 days old
      invocations: 0, // unused -> prune
      regressions_attributed: 0,
      status: "active",
    },
    {
      artifact_id: "healthy-skill",
      type: "skill",
      installed_at: new Date().toISOString(),
      invocations: 10,
      regressions_attributed: 0,
      status: "active",
    },
  ];

  saveUtilityRegistry(initialRecords, registryPath);

  const pruneRes = pruneArtifacts({
    registryPath,
    piAgentRoot: mockPiAgentRoot,
    maxRegressions: 2,
    maxInactivityDays: 30,
  });

  assert.equal(pruneRes.pruned_count, 2);
  assert.ok(pruneRes.decommissioned.includes("faulty-skill"));
  assert.ok(pruneRes.decommissioned.includes("stale-ext"));

  // Check file removal
  assert.equal(existsSync(mockSkillDir), false);
  assert.equal(existsSync(mockExtDir), false);

  // Check updated registry
  const updated = loadUtilityRegistry(registryPath);
  const faulty = updated.find((r) => r.artifact_id === "faulty-skill");
  assert.equal(faulty?.status, "decommissioned");
  const healthy = updated.find((r) => r.artifact_id === "healthy-skill");
  assert.equal(healthy?.status, "active");
});
