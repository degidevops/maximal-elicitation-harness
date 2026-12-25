import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export async function runTask() {
  const specPath = join(process.cwd(), "SPEC.md");
  if (!existsSync(specPath)) {
    return {
      pass: false,
      score: 0.0,
      detail: "SPEC.md is missing",
      failure_class: "missing_spec",
    };
  }

  const content = readFileSync(specPath, "utf-8");

  // Core L6 architectural invariants required by SPEC.md
  const checks = [
    { name: "Three-layer mutation model (L1/L2/L3)", pattern: /Three-layer mutation model|L1 locked|L2 add-only|L3 free/i },
    { name: "In-band signal recorder", pattern: /signal-recorder|in-band/i },
    { name: "Out-of-band builder", pattern: /out-of-band builder|run-cycle/i },
    { name: "Evaluation gate (no regression)", pattern: /no regression|evaluation gate/i },
    { name: "Automatic rollback", pattern: /automatic rollback|revert/i },
    { name: "Resource caps", pattern: /caps\.yaml|hard caps/i },
  ];

  let matched = 0;
  const missing: string[] = [];

  for (const c of checks) {
    if (c.pattern.test(content)) {
      matched++;
    } else {
      missing.push(c.name);
    }
  }

  const score = matched / checks.length;
  const pass = matched === checks.length;

  return {
    pass,
    score,
    detail: `${matched}/${checks.length} self-evolution architectural criteria satisfied in SPEC.md`,
    failure_class: pass ? undefined : "spec_architectural_contract_weakened",
    missing: missing.length > 0 ? missing : undefined,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTask().then((res) => {
    console.log(JSON.stringify(res));
    if (!res.pass) process.exit(1);
  });
}
