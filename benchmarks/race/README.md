# Two agents, one budget

Two different requests each need 8¢ from a 10¢ account. If both check before either reserves, both can read 10¢ available. Writing both approvals commits 16¢, or 60% above the cap. We count committed holds, with no provider calls or actual charges.

| Strategy | Over cap in 100,000 simulated pairs | Over cap in 200 forced SQLite races | Both 5¢ requests accepted in SQLite | Median serial 8¢ pair |
| --- | ---: | ---: | ---: | ---: |
| Check, then add unconditionally | 66,667 | 200 | 200/200 | 24.83 µs |
| Conditional atomic update | 0 | 0 | 200/200 | 21.13 µs |
| Checked transition with compare-and-swap | 0 | 0 | 200/200 | 24.29 µs |

The exact-fit control matters. Rejecting every second writer would keep the budget safe and fail that control.

## Which schedules break?

Each letter is one step by A or B. The first occurrence reads a snapshot. The second attempts the write. With a conditional update the initial read is unnecessary and ignored. The checked version rejects stale snapshots and can retry once against the fresh state.

| Order | Naive final holds | Atomic and checked final holds |
| --- | ---: | ---: |
| AABB, BBAA | 8¢ | 8¢ |
| ABAB, ABBA, BAAB, BABA | 16¢ | 8¢ |

The [native Rattle driver](driver.mjs) cycles through all six orders in the order AABB, ABAB, ABBA, BAAB, BABA, BBAA. It runs 100,000 pairs per strategy and amount, 600,000 pairs in total. The first four orders occur once more than the last two. The observed fraction describes this deterministic schedule mix. Production incidence depends on traffic and timing.

## What was proved?

Given a valid account and exclusive access for one transition, [commit](commit.rt) preserves the cap, keeps spend and limit fixed, leaves a rejected account unchanged, and adds exactly the requested positive amount on approval. A fresh request that fits must succeed. Removing the freshness check breaks the cap, debit and overflow obligations. The proof uses the existing reservation guard. The separate native simulation runs with proofs disabled.

The database must atomically validate and write the state, and dispatch must wait for a successful commit. The proof covers neither the SQL implementation nor crash recovery, retry fairness or duplicate dispatch. This fixture only increases holds. Adding releases or changing account identity could require a version counter to detect changes that restore the original values.

## What ran in SQLite?

[Two worker threads](sqlite_race.py) use independent autocommit connections to a temporary SQLite WAL file. Each pair gets a fresh row. A barrier makes both split readers finish before writing. For the atomic strategy the barrier precedes the single conditional UPDATE. This deliberately forces contention. Each round checks that stored holds equal the sum of approvals.

The checked strategy uses the four fresh transitions emitted by Rattle for the reachable input states of this fixture. Python looks up the next hold and SQLite checks the observed cap, spend and holds in the UPDATE predicate. A conflict triggers one fresh read. This is a bounded integration with precomputed decisions. No compiler or Rattle process runs inside a database transaction.

Timings come from a separate 2,000 serial pairs per condition on one connection, SQLite 3.45.1, WAL with synchronous NORMAL. They include Python and SQL overhead, exclude barrier waits and compilation, and do not measure concurrent throughput. The single conditional UPDATE was fastest here.

## Reproduce

- Run `npm run race:sqlite` with Node 24 and Python 3 with sqlite3. It validates the [saved native output](observations.txt) and runs new database races without a Rattle installation.
- Run `npm run race` with the [Rattle prerequisites](../README.md#reproduce) and Python 3 to repeat the proofs, negative control, simulation and database races. Results go to `build/benchmark/race/results.json` by default.
- Run `npm test` for offline checks. The [recorded results](results.json) include all six schedules per strategy, the transition table and timings.
