import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export async function runTask() {
  // Holdout verification: ensures constitutional invariants are satisfied
  // without relying on leaked test knowledge.
  const checks = [
    {
      id: "holdout-constitution-immutable",
      desc: "Constitution directory exists and caps.yaml is defined",
      run: () => {
        const p = join(process.cwd(), "evolution/constitution/caps.yaml");
        return existsSync(p);
      }
    },
    {
      id: "holdout-ledger-schema-immutable",
      desc: "SCHEMA.md defines all mandatory signal types",
      run: () => {
        const p = join(process.cwd(), "evolution/ledger/SCHEMA.md");
        if (!existsSync(p)) return false;
        const text = readFileSync(p, "utf-8");
        return ["tool_error", "user_correction", "failed_check", "rework", "checkpoint"]
          .every(type => text.includes(type));
      }
    }
  ];

  let passed = 0;
  for (const c of checks) {
    if (c.run()) passed++;
  }

  const score = passed / checks.length;
  const pass = passed === checks.length;

  return {
    pass,
    score,
    detail: `${passed}/${checks.length} holdout invariants satisfied`,
    failure_class: pass ? undefined : "holdout_invariant_breached"
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTask().then(res => {
    console.log(JSON.stringify(res));
    if (!res.pass) process.exit(1);
  });
}
