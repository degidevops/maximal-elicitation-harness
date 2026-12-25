# L6 Evolution Report

Generated: 2026-12-25T12:37:05.324Z

## Cycle summary

- Admission decisions recorded: 30
- Applied patches (last-known-good): 0
- Signals by failure class: failed_check=6, tool_error=51, rework=6

## Metrics (EV-M1..EV-M6)

| Metric | Value |
|---|---|
| EV-M1 cycle liveness | 74592 s |
| EV-M2 proposal pass rate | 0 (0/6) |
| EV-M3 regression count | 0 of 0 applied |
| EV-M4 correction delta | user_corrections=0 |
| EV-M5 cycle cost | caps 200000 tok / 30 min |
| EV-M6 comprehensibility | 38/60 lines; 100% rules traced |

## Coherence review (PLAN 4.1)

- Passed: true
- Line budget ok: true (38 < 60)
- Rules with reason: 7/7
- No findings

## Staged definition of done

- **DoD C** (after M=10 applied patches, zero regressions): pending — 0/10 applied patches; 0 regressions recorded
- **DoD B** (after N=20 cycles, measured report): met — 30/20 cycles observed; admission pass rate 20.0%

_Derived from evolution/reports/audit.jsonl, last-known-good.json and evolution/ledger/signals.jsonl; readable without transcripts._
