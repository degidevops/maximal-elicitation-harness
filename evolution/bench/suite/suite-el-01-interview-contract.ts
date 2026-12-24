import { readFileSync } from "node:fs";
import { join } from "node:path";

export async function runTask() {
  const skillPath = join(process.cwd(), ".agents/skills/interview/SKILL.md");
  let content: string;
  try {
    content = readFileSync(skillPath, "utf-8");
  } catch (err: any) {
    return {
      pass: false,
      score: 0.0,
      detail: `Failed to read interview SKILL.md: ${err.message}`,
      failure_class: "missing_interview_skill"
    };
  }

  // Elicitation gates & patterns required by SPEC-HARNESS.md & prototype fase-1
  const checks = [
    { name: "option formatting (A/B/C)", pattern: /A\).*B\).*C\)/s },
    { name: "rekomendasi clause", pattern: /rekomendasi/i },
    { name: "escape hatch", pattern: /escape hatch|kustom/i },
    { name: "ambiguity ledger", pattern: /ambiguity ledger/i },
    { name: "spec closure gate", pattern: /spec closure|closure gate/i }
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
    detail: `${matched}/${checks.length} elicitation criteria present in interview skill`,
    failure_class: pass ? undefined : "elicitation_contract_weakened",
    missing: missing.length > 0 ? missing : undefined
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTask().then(res => {
    console.log(JSON.stringify(res));
    if (!res.pass) process.exit(1);
  });
}
