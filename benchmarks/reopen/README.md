# Experiment 12 — Can a frozen budget reopen safely after a crash?

Across 800 frozen $1 jobs, all 200 with final, current, matching evidence resumed and spent exactly the remaining budget. All 600 with insufficient or contradictory evidence stayed frozen. A second run reproduced the counts. [Recorded results](results.json) include the timing sample.

| Provider evidence | Reopened / 100 | Outcome |
| --- | ---: | --- |
| Confirmed | 100 | Pending hold settled |
| Delayed confirmation | 100 | First poll denied, second accepted after publication |
| Earlier freeze generation | 0 | Stale evidence |
| Provisional statement | 0 | Awaiting finality |
| Missing charge | 0 | Missing evidence cannot release a hold |
| Duplicate charge | 0 | Extra billing row |
| One-cent overcharge | 0 | Amount mismatch |
| Two opposite one-cent errors | 0 | Correct total, incorrect individual amounts |

## Crash protocol

The [worker](worker.ts) seeds one settled request and a disputed 20¢ hold per job. These are controlled recovery fixtures. The agent runtime stores the freeze generation in SQLite and checks it inside transactional admission for new requests and retries. The controller kills three successive workers using SIGKILL, once per checkpoint across the whole run.

1. After all freezes and simulated provider statements are stored, restart and probe a blocked request.
2. After settling the first job inside an uncommitted recovery transaction, restart and verify that the hold and freeze both survived rollback.
3. After committing that recovery, restart and verify that the job is open, the hold settled and a repeated poll changes nothing. Check the remaining jobs, reject oversize calls and attempt exact-fit spending.

The [reconciler](reconcile.ts) locks both local SQLite databases while checking the snapshot. It requires a final report for the current freeze generation and compares every request ID and amount. A new bill invalidates the simulated report. Settlement and release commit together in the ledger. A freeze is durable once committed. The interval between detecting a fault and recording a freeze remains outside this experiment.

## Timing and scope

In the saved run, 199 successful recovery polls took 2.78 ms at p50 and 3.62 ms at p95. This excludes waiting for provider evidence. The separate 101.43 ms sample covers spawning a replacement worker after the mid-transaction crash through successful recovery of job zero and process termination. It is a single local observation.

The [Rattle rule](../../implementations/rattle/breaker/src/lib.rt) proves reopening requires a frozen job, current and final evidence, a positive match flag and equal totals within 100 cents. It also requires approval when those conditions hold. The host supplies the flags. The proof excludes report authenticity, matching logic, storage, process behavior and the separately compiled executable. A remote provider cannot be locked like this simulator. The test assumes trustworthy finality and covers process crashes, not power loss.

Run `npm run reopen` on Linux with Node 24 and the [Rattle toolchain](../../docs/rattle-setup.md). It checks theorem and typing artifacts, probes 96 adapter inputs and runs the recovery workload. `npm test` exercises the TypeScript fallback and crash checkpoints offline.
