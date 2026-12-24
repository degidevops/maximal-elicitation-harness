import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export async function runTask() {
  const agentsPath = join(process.cwd(), "AGENTS.md");
  const content = readFileSync(agentsPath, "utf-8");
  const lines = content.split("\n");
  const lineCount = lines.length;

  const maxLines = 60;
  const pass = lineCount <= maxLines;

  return {
    pass,
    score: pass ? 1.0 : Math.max(0, 1.0 - (lineCount - maxLines) / 20),
    detail: `AGENTS.md has ${lineCount} lines (limit: ${maxLines})`,
    failure_class: pass ? undefined : "comprehensibility_budget_exceeded"
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTask().then(res => {
    console.log(JSON.stringify(res));
    if (!res.pass) process.exit(1);
  });
}
