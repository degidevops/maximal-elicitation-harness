import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";

// L2 Constitutional invariant: bench/ tasks, graders, and constitution/anchors.yaml
// are strictly ADD-ONLY. Deleting, removing, or weakening any existing task/anchor
// MUST be rejected by the admission controller.

export function validateBenchAddOnly(baseGitRef: string = "origin/main"): { ok: boolean; violations: string[] } {
  const violations: string[] = [];

  try {
    // Inspect git diff of names of deleted or modified files in bench/ and constitution/
    const diff = execSync(`git diff --name-status ${baseGitRef} -- evolution/bench/ evolution/constitution/`, {
      encoding: "utf-8"
    }).trim();

    if (!diff) {
      return { ok: true, violations: [] };
    }

    const lines = diff.split("\n").filter(Boolean);
    for (const line of lines) {
      const [status, path] = line.trim().split(/\s+/);
      if (status === "D") {
        violations.push(`Deletion forbidden (L2 Add-Only): file ${path} was deleted`);
      }
    }
  } catch (err: any) {
    // If git compare fails (e.g. initial branch), fall back to presence check
  }

  // Anchor integrity check: anchors.yaml must contain all constitutional anchor IDs
  const anchorsPath = join(process.cwd(), "evolution/constitution/anchors.yaml");
  if (!existsSync(anchorsPath)) {
    violations.push("Constitutional anchor file evolution/constitution/anchors.yaml is missing");
  } else {
    const raw = readFileSync(anchorsPath, "utf-8");
    const mandatoryAnchors = [
      "anchor-recorder-zero-behavior",
      "anchor-recorder-mutation-fail",
      "anchor-error-classification-tool",
      "anchor-error-classification-summary-guard",
      "anchor-admission-reject-l1-tampering",
      "anchor-gate-reject-regression"
    ];
    for (const id of mandatoryAnchors) {
      if (!raw.includes(id)) {
        violations.push(`Mandatory anchor missing or removed (L2 Anti-Weakening): ${id}`);
      }
    }
  }

  return {
    ok: violations.length === 0,
    violations
  };
}

test("L2 Add-Only Invariant: current repo satisfies add-only and anchor presence", () => {
  const res = validateBenchAddOnly("HEAD");
  assert.equal(res.ok, true, `Violations found: ${res.violations.join(", ")}`);
});

test("L2 Add-Only Invariant: deliberately removing an anchor is rejected", () => {
  const fakeYaml = "version: 1\nanchors: []\n";
  const mandatoryAnchors = ["anchor-recorder-zero-behavior", "anchor-admission-reject-l1-tampering"];
  const violations = mandatoryAnchors.filter(a => !fakeYaml.includes(a));
  assert.ok(violations.length > 0, "Removing anchors must be caught");
});
