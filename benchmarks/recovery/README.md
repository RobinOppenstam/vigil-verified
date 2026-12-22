# The worker died after the provider charged 8¢

A worker reserves 8¢ against a 10¢ cap. The provider records a charge. The worker dies before the local receipt commits. On restart the ledger still shows 8¢ held and zero spent. Can the worker safely submit the request again?

## Results

We killed a worker with SIGKILL at each of seven named checkpoints for each strategy. A new process recovered the same logical job. A second recovery had to leave both databases unchanged.

| Strategy | Duplicate charges | Unresolved holds | Correctly settled once |
| --- | ---: | ---: | ---: |
| Fresh key on retry | 2/7 | 0/7 | 5/7 |
| Persist and reuse the key | 0/7 | 0/7 | 7/7 |
| Wait on uncertain delivery | 0/7 | 4/7 | 3/7 |

These are selected crash locations, not production probabilities. [Raw snapshots](trials.json) record held and spent cents, the local request state and the independent provider bill. No real API or money was used.

| Crash location | Durable local state | Provider bill | Fresh key after restart | Stable key after restart | Wait after restart |
| --- | --- | ---: | ---: | ---: | --- |
| Inside reservation transaction | Absent | 0¢ | 8¢ | 8¢ | Settled |
| Reservation committed | Reserved | 0¢ | 8¢ | 8¢ | Settled |
| Marked pending before sending | Pending | 0¢ | 8¢ | 8¢ | Held |
| Inside provider transaction | Pending | 0¢ | 8¢ | 8¢ | Held |
| Provider committed | Pending | 8¢ | 16¢ | 8¢ | Held |
| Inside settlement transaction | Pending | 8¢ | 16¢ | 8¢ | Held |
| Settlement committed | Done | 8¢ | 8¢ | 8¢ | Settled |

The two retry columns show the final provider bill. Every completed local ledger reported only 8¢ spent. A pending row alone cannot distinguish an unprocessed request from one already billed. The waiting strategy needs an authoritative status check or reconciliation to make progress.

## What if recovery crashes too?

In a [separate control](repeated.json), we killed the worker twice immediately after the provider commit. With the same durable key and provider deduplication, the bill stayed at 8¢ through both crashes and the final restart. When the simulated provider ignored the same key, the bill grew from 8¢ to 16¢ to 24¢. Both local ledgers finished at 8¢.

## What the proof covers

[Rattle](settle.rt) checks a separate model of a single serialized account. Settlement requires a confirmed receipt and an active hold. A valid charge transfers into spend, clears the hold and preserves the cap. Rejected transitions preserve the account. Applying the same charge immediately again fails, even for a zero charge. [Removing the confirmation guard](proof.json) breaks the finality clause.

The proof assumes the receipt belongs to the outstanding operation. It does not verify Python, SQLite, identity matching across later requests or the provider. Local settlement safety cannot guarantee a single external charge.

## Reproduce

Run `npm run recovery:sqlite` with Python 3 and SQLite on Linux. Run `npm run recovery` with the [Rattle prerequisites](../README.md#reproduce) for the crash matrix and proof checks. Run `npm test` to check the recorded evidence. Outputs go under `build/benchmark/recovery/` unless `BENCH_OUT` is set.

The [harness](crash.py) uses two separate temporary SQLite WAL files with FULL synchronization. It stores the request key and hold in one local transaction and uses an independent provider transaction with a unique key. The worker kills only itself. The parent checks its exit signal, reopens both files and checks integrity and balances. SQLite is embedded in the worker. This tests process death during database writes, not storage failure, power loss or a separate database server crash. There is one logical job, a fixed payload, one worker at a time and no key expiry.
