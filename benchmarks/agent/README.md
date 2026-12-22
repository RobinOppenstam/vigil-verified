# Experiment 9 — Can an agent stay under $1?

A scripted local shopping agent searches stores and verifies the best offer it has seen. Each job gets 100 cents. The agent keeps proposing calls even after exhausting its budget. All three implementations verified at least one offer in every job.

| Implementation | Jobs over $1 / 2,500 | Highest bill | False denials | p50 / p95 ms | Proposals/s |
| --- | ---: | ---: | ---: | ---: | ---: |
| Naive TypeScript | 2,500 | $1.25 | 0 | 0.127 / 0.302 | 13,260 |
| Transactional TypeScript | 0 | $1.00 | 0 | 0.133 / 0.396 | 12,559 |
| Rattle + transactional TypeScript | 0 | $1.00 | 0 | 0.660 / 1.062 | 4,640 |

[Recorded run](results.json) on Linux x64 with Node 24.12.0. The naive client overspent by $262.10 across the jobs. Its ledger missed $198.51 of bills. It accepted 1,740 proposals in waves that started at or above $1. Each transactional client rejected all 10,904 such proposals, recovered 3,847 timeouts and finished with no open reservations. All money is simulated. A [second full run](repeat.json) reproduced every non-timing counter.

## Workload

- Each implementation gets 2,500 independent jobs with the same deterministic schedule of 40 proposals each. Prices range from 3 to 7 cents. This deliberately saturated workload gives no estimate of real-world incident rates.
- The [agent](loop.ts) admits a wave of four proposals in order before awaiting concurrent tool executions. It chooses which store to verify from earlier results. Async calls overlap on a single Node event loop. SQLite writes are synchronous. There is no live model, network API or competing ledger writer.
- A separate SQLite provider charges before replying. Every thirteenth proposal starting at index 2 loses its first reply if dispatched. One automatic retry goes through admission again. The naive client counts receipts only and sends fresh keys. Both transactional clients persist a reservation inside BEGIN IMMEDIATE and reuse the request key on retry. The provider honors those keys. This comparison changes both reservation and retry behavior.
- Once per 500 jobs a worker kills itself with SIGKILL after the first charge and before any receipt. A new process checks the on-disk state and repeats the interrupted wave. The bill includes the pre-crash charge. Retries and crash replays do not inflate the proposal count.
- A false denial means the provider bill plus earlier newly committed costs in that wave could still fit the rejected proposal. This oracle respects admission order and treats an already billed idempotent replay as free. It does not optimize an alternative itinerary.
- Latency starts when a wave opens and ends at denial or completion, including any retry. Throughput counts proposals including denials over resumed worker loop time. Process startup, crash injection and compilation are excluded. The Rattle process exchanges a request and reply over pipes per new decision. Timing includes that overhead and SQLite, so these numbers cannot isolate language speed.

## Proof boundary and reproduction

The [build](build.sh) checks the [budget predicate](../../implementations/rattle/src/lib.rt) with Bazel and requires theorem and typing artifacts. It then compiles the same source with a small binary I/O adapter using Rattle's unproved executable build. The proof covers safety and completeness of a serialized reservation decision over nonnegative inputs. It does not cover the executable, bridge, agent, transactions or provider. Both transactional variants achieved the same aggregate behavior here.

From the repository root on Linux with Node 24 and the [local toolchain](../../docs/rattle-setup.md) prepared, run

```sh
npm run agent
JOBS=10 npm run agent
```

The default run checks aggregate agreement between transactional implementations, provider reconciliation, overspending, open holds and false denials. It uses fresh temporary databases and terminates only its own crash-test workers. Run `npm test` for offline TypeScript regressions without Rattle.
