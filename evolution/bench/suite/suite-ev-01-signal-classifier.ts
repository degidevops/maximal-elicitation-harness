import { FAILED_CHECK_RE, CORRECTION_RE } from "../../../.pi/extensions/signal-recorder/core.ts";

export async function runTask() {
  const tests = [
    { input: "FAIL src/a.test.ts", re: FAILED_CHECK_RE, want: true, label: "test fail header" },
    { input: "npm ERR! code E404", re: FAILED_CHECK_RE, want: true, label: "npm error" },
    { input: "3 tests failed", re: FAILED_CHECK_RE, want: true, label: "failed count" },
    { input: "fail 0", re: FAILED_CHECK_RE, want: false, label: "summary fail 0 guard" },
    { input: "0 failed", re: FAILED_CHECK_RE, want: false, label: "summary 0 failed guard" },
    { input: "bukan itu, salah port", re: CORRECTION_RE, want: true, label: "ID correction" },
    { input: "that's wrong, please revert", re: CORRECTION_RE, want: true, label: "EN correction" },
    { input: "terima kasih sudah selesai", re: CORRECTION_RE, want: false, label: "polite closure" },
  ];

  let passed = 0;
  const failures: string[] = [];

  for (const t of tests) {
    const got = t.re.test(t.input);
    if (got === t.want) {
      passed++;
    } else {
      failures.push(`${t.label}: expected ${t.want}, got ${got} for '${t.input}'`);
    }
  }

  const score = passed / tests.length;
  const pass = passed === tests.length;

  return {
    pass,
    score,
    detail: `${passed}/${tests.length} classification heuristics matched`,
    failure_class: pass ? undefined : "classifier_regression",
    failures: failures.length > 0 ? failures : undefined
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTask().then(res => {
    console.log(JSON.stringify(res));
    if (!res.pass) process.exit(1);
  });
}
