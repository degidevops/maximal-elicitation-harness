import { readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

export interface TaskResult {
  id: string;
  category: "suite" | "replay" | "holdout";
  pass: boolean;
  score: number;
  detail?: string;
  failure_class?: string;
}

export interface BenchRunSummary {
  timestamp: string;
  git_ref: string;
  total_tasks: number;
  passed_tasks: number;
  pass_rate: number;
  overall_score: number;
  results: TaskResult[];
}

export async function runBench(gitRef: string = "HEAD"): Promise<BenchRunSummary> {
  const root = process.cwd();
  const tasks: Array<{ id: string; category: "suite" | "replay" | "holdout"; path: string }> = [];

  // 1. Collect suite tasks
  const suiteDir = join(root, "evolution/bench/suite");
  if (existsSync(suiteDir)) {
    for (const f of readdirSync(suiteDir)) {
      if (f.endsWith(".ts")) {
        tasks.push({ id: f.replace(/\.ts$/, ""), category: "suite", path: join(suiteDir, f) });
      }
    }
  }

  // 2. Collect replay tasks
  const replayGrade = join(root, "evolution/bench/replay/grade-replay.ts");
  if (existsSync(replayGrade)) {
    tasks.push({ id: "replay-events", category: "replay", path: replayGrade });
  }

  // 3. Collect holdout tasks
  const holdoutGrade = join(root, "evolution/bench/holdout/grade-holdout.ts");
  if (existsSync(holdoutGrade)) {
    tasks.push({ id: "holdout-invariants", category: "holdout", path: holdoutGrade });
  }

  const results: TaskResult[] = [];

  for (const t of tasks) {
    try {
      const mod = await import(`file://${t.path}`);
      if (typeof mod.runTask !== "function") {
        results.push({
          id: t.id,
          category: t.category,
          pass: false,
          score: 0.0,
          detail: "Module does not export runTask()",
          failure_class: "malformed_bench_task"
        });
        continue;
      }
      const res = await mod.runTask();
      results.push({
        id: t.id,
        category: t.category,
        pass: Boolean(res.pass),
        score: typeof res.score === "number" ? res.score : (res.pass ? 1.0 : 0.0),
        detail: res.detail,
        failure_class: res.failure_class
      });
    } catch (err: any) {
      results.push({
        id: t.id,
        category: t.category,
        pass: false,
        score: 0.0,
        detail: `Execution error: ${err.message}`,
        failure_class: "bench_execution_error"
      });
    }
  }

  const passed = results.filter(r => r.pass).length;
  const total = results.length;
  const avgScore = total > 0 ? results.reduce((acc, r) => acc + r.score, 0) / total : 0;

  return {
    timestamp: new Date().toISOString(),
    git_ref: gitRef,
    total_tasks: total,
    passed_tasks: passed,
    pass_rate: total > 0 ? passed / total : 0,
    overall_score: avgScore,
    results
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runBench().then(summary => {
    console.log(JSON.stringify(summary, null, 2));
    if (summary.pass_rate < 1.0) {
      process.exit(1);
    }
  });
}
