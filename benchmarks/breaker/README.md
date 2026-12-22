# Experiment 11 — How late is too late to freeze a budget?

The [experiment 10 provider](../provider/run.ts) still takes the money. This time a circuit breaker can stop later requests and retries. We replayed 625 independent $1 jobs per scenario and schedule, 40 proposals per job, in waves of four. The [baseline](../provider/results.json) is the archived Rattle run without enforcement.

## Results

| Provider behavior | Jobs over $1 without breaker | Over $1 checking every 4 proposals | Over $1 checking every 20 proposals |
| --- | ---: | ---: | ---: |
| Honest | 0 | 0 | 0 |
| Bills retries again | 625 | 0 | 540 |
| Adds one cent to the first charge | 162 | 0 | 0 |
| Issues contradictory receipts | 0 | 0 | 0 |

**Duplicate charges still cost money.** Checking every wave caught each job after its first duplicate. Across 625 jobs the provider collected $31.45 more than the reservations, with a maximum bill of 92¢. Every fifth wave allowed 939 duplicates costing $46.73, with a maximum bill of $1.12 and $29.69 in total spending above the caps. Both schedules detected all 625 affected jobs.

**Earlier freezes also stopped useful work.** With duplicate billing, checking every wave reduced approvals by 7,120 relative to the baseline. Only 432 jobs verified an offer, compared with 625 on the slower schedule. The honest control kept all 12,500 approvals and had zero freezes under either schedule.

**Receipt alerts acted in wave one.** Both receipt faults blocked 145 retries and reduced approvals by 10,000 per scenario under either schedule. No job reached offer verification. The extra cent still cost $6.25 across 625 jobs. Contradictory receipts caused no extra charge, yet all jobs froze. Open holds totaled $38.47 for overcharges and $7.19 for conflicts, including pending calls whose retries were blocked. These holds require follow-up.

The workload fixes the first timeout within the first 13 proposals and both receipt faults on the first call. A late first fault near the cap could cause an overrun before even the fastest check.

## How it works

- Compare each receipt with its reservation in SQLite and the previous receipt for that ID. Reject a mismatch without settling the hold. A contradictory second receipt leaves the first settlement intact.
- Check receipt alarms after the parallel calls return, before authorizing retries and again after retries. A receipt alarm takes priority over the regular reconciliation schedule. Calls already in flight can still bill.
- Compare the independent provider bill with spent plus held after every wave or every fifth wave. Every dispatched call in this simulation bills in full before a timeout. A real provider may delay reporting or charge less. Aggregate reconciliation can miss offsetting errors.
- On an alarm, freeze that job for the remainder of its ten waves. The runner asserts that the bill never increases after freezing. No refund, automatic release of disputed holds, crash recovery or persistent freeze state is modeled.

## What is proved

The [Rattle predicate](../../implementations/rattle/breaker/src/lib.rt) must freeze on an invalid receipt flag, unequal totals or an existing freeze. A healthy, unfrozen, balanced observation must stay open. The TypeScript host latches the result in memory. It supplies the inputs and chooses when to check. The theorem covers the predicate. Scheduling, receipt validation, database reads, the executable and the provider remain outside the proof.

Run `npm run breaker` on Linux with Node 24 and the [Rattle toolchain](../../docs/rattle-setup.md). Bazel checks theorem and typing artifacts before a separate unproved executable build. The runner probes the binary adapter and compares every live decision to a TypeScript expression. Run `npm test` for offline regression cases. [Raw results](results.json) report integer cents and counts across jobs. All payments and tools are simulated.
