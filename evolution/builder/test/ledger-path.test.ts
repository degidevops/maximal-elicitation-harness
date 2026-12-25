import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { homedir } from "node:os";
import { getLedgerPath } from "../ledger-path.ts";

test("ledger-path: default path is ~/.mcness/signals.jsonl", () => {
  const prevEnv = process.env.MCNESS_LEDGER_PATH;
  const prevLocal = process.env.MCNESS_LOCAL_LEDGER;
  delete process.env.MCNESS_LEDGER_PATH;
  delete process.env.MCNESS_LOCAL_LEDGER;
  try {
    const p = getLedgerPath("/any/dir");
    assert.equal(p, join(homedir(), ".mcness", "signals.jsonl"));
  } finally {
    if (prevEnv !== undefined) process.env.MCNESS_LEDGER_PATH = prevEnv;
    if (prevLocal !== undefined) process.env.MCNESS_LOCAL_LEDGER = prevLocal;
  }
});

test("ledger-path: MCNESS_LOCAL_LEDGER=1 uses local workspace evolution/ledger/signals.jsonl", () => {
  const prevEnv = process.env.MCNESS_LEDGER_PATH;
  const prevLocal = process.env.MCNESS_LOCAL_LEDGER;
  delete process.env.MCNESS_LEDGER_PATH;
  process.env.MCNESS_LOCAL_LEDGER = "1";
  try {
    const root = "/custom/repo";
    const p = getLedgerPath(root);
    assert.equal(p, join(root, "evolution", "ledger", "signals.jsonl"));
  } finally {
    if (prevEnv !== undefined) process.env.MCNESS_LEDGER_PATH = prevEnv;
    if (prevLocal !== undefined) process.env.MCNESS_LOCAL_LEDGER = prevLocal;
  }
});

test("ledger-path: MCNESS_LEDGER_PATH takes precedence over all other settings", () => {
  const prevEnv = process.env.MCNESS_LEDGER_PATH;
  const prevLocal = process.env.MCNESS_LOCAL_LEDGER;
  process.env.MCNESS_LEDGER_PATH = "/explicit/custom/path.jsonl";
  process.env.MCNESS_LOCAL_LEDGER = "1";
  try {
    const p = getLedgerPath("/custom/repo");
    assert.equal(p, "/explicit/custom/path.jsonl");
  } finally {
    if (prevEnv !== undefined) process.env.MCNESS_LEDGER_PATH = prevEnv;
    else delete process.env.MCNESS_LEDGER_PATH;
    if (prevLocal !== undefined) process.env.MCNESS_LOCAL_LEDGER = prevLocal;
    else delete process.env.MCNESS_LOCAL_LEDGER;
  }
});
