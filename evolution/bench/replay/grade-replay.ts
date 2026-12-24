import { readFileSync } from "node:fs";
import { join } from "node:path";
import { classifyToolEnd, CORRECTION_RE } from "../../../.pi/extensions/signal-recorder/core.ts";

export async function runTask() {
  const replayPath = join(process.cwd(), "evolution/bench/replay/replay-session-events.jsonl");
  const raw = readFileSync(replayPath, "utf-8");
  const lines = raw.trim().split("\n").filter(Boolean);

  let passed = 0;
  const failures: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const item = JSON.parse(lines[i]);
    let actualType: string | null = null;

    if (item.event === "tool_execution_end") {
      const resultObj = typeof item.output === "string"
        ? { content: [{ type: "text", text: item.output }] }
        : undefined;
      const entry = classifyToolEnd(
        { toolName: item.toolName, isError: Boolean(item.isError), result: resultObj },
        "replay-session"
      );
      actualType = entry ? entry.type : null;
    } else if (item.event === "message_end" && item.role === "user") {
      actualType = CORRECTION_RE.test(item.text) ? "user_correction" : null;
    }

    if (actualType === item.expectedType) {
      passed++;
    } else {
      failures.push(`Line ${i + 1}: expected type ${item.expectedType}, got ${actualType}`);
    }
  }

  const score = passed / lines.length;
  const pass = passed === lines.length;

  return {
    pass,
    score,
    detail: `${passed}/${lines.length} replay events matched expected outcome`,
    failure_class: pass ? undefined : "replay_regression",
    failures: failures.length > 0 ? failures : undefined
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTask().then(res => {
    console.log(JSON.stringify(res));
    if (!res.pass) process.exit(1);
  });
}
