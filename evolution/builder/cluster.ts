import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { getLedgerPath } from "./ledger-path.ts";

export interface SignalEntry {
  ts: string;
  type: string;
  session_id: string;
  entry_ref: string | null;
  task_ref: string | null;
  signature: string;
  detail: Record<string, unknown>;
}

export interface SignalCluster {
  signature: string;
  type: string;
  count: number;
  first_seen: string;
  last_seen: string;
  sample_details: Array<Record<string, unknown>>;
  qualifies_for_patch: boolean;
}

export function readLedger(ledgerPath?: string): SignalEntry[] {
  const p = ledgerPath ?? getLedgerPath();
  if (!existsSync(p)) return [];
  const raw = readFileSync(p, "utf-8");
  const entries: SignalEntry[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      entries.push(JSON.parse(trimmed));
    } catch {
      // skip corrupted lines
    }
  }
  return entries;
}

export function clusterSignals(
  entries: SignalEntry[],
  minOccurrences: number = 2
): SignalCluster[] {
  // Checkpoints are cycle trigger boundaries, not error clusters to patch
  const failureEntries = entries.filter((e) => e.type !== "checkpoint");

  const map = new Map<string, { type: string; timestamps: string[]; details: Array<Record<string, unknown>> }>();

  for (const e of failureEntries) {
    const existing = map.get(e.signature);
    if (!existing) {
      map.set(e.signature, {
        type: e.type,
        timestamps: [e.ts],
        details: [e.detail],
      });
    } else {
      existing.timestamps.push(e.ts);
      if (existing.details.length < 5) {
        existing.details.push(e.detail);
      }
    }
  }

  const clusters: SignalCluster[] = [];
  for (const [sig, data] of map.entries()) {
    const count = data.timestamps.length;
    clusters.push({
      signature: sig,
      type: data.type,
      count,
      first_seen: data.timestamps[0],
      last_seen: data.timestamps[data.timestamps.length - 1],
      sample_details: data.details,
      qualifies_for_patch: count >= minOccurrences || data.type === "gate_violation",
    });
  }

  return clusters.sort((a, b) => b.count - a.count);
}
