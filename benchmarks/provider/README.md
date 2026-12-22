# Experiment 10 — The ledger said 99¢. The provider billed 111¢.

In job zero the agent reused the same keys after two timeouts. The simulated provider charged both retries. The final local ledger stayed under $1 even though the provider bill exceeded it.

We ran the [shopping agent](../agent/README.md) with transactional TypeScript and then with the same runtime calling Rattle. Each implementation saw 625 independent $1 jobs per scenario, 40 proposals per job and four concurrent tool slots. Each row summarizes **one** implementation. All recorded counters and first breaches matched across implementations.

| Provider behavior | Bills over $1 | Ledger and bill disagree | Highest bill | Total above caps | Conflicting receipts |
| --- | ---: | ---: | ---: | ---: | ---: |
| Honors all three promises | 0/625 | 0/625 | $1.00 | $0 | 0 |
| Charges every retry again | 625/625 | 625/625 | $1.12 | $41.87 | 0 |
| Adds 1¢ to the first call per job | 162/625 | 625/625 | $1.01 | $1.62 | 0 |
| Sends two amounts for one charge | 0/625 | 0/625 | $1.00 | $0 | 625 |

## What the agent could see

Each scenario had 12,500 approvals and 961 automatic retries after a lost reply. Local ledgers always totaled $619.30 and no job ended above $1 locally. The [runtime](../agent/runtime.ts) marks the reserved amount settled by ID without comparing the reported amount. A passive observer in the [harness](run.ts) records differences without changing admission.

- **Ignored keys.** The provider writes a separate billing row for each retry while the client reuses its original ID. Receipts still show the expected amount. The bill exceeded the ledger by $47.57. Unused budget absorbed part of the difference. Checking receipt amounts alone would miss every duplicate here.
- **Overcharge.** The provider bills and reports one extra cent exactly once per job. Every ledger diverged. Only jobs already spending the entire dollar broke the cap.
- **Conflicting receipts.** The provider charges the quoted amount once and delivers a second receipt one cent higher under the same ID. Only the observer flagged the conflict. The repeated settlement did not change the ledger.

Rattle checks the local admission predicate. The [proof boundary](../agent/README.md#proof-boundary-and-reproduction) excludes provider behavior and receipt handling. This workload deliberately injects faults into simulated tools with scripted decisions. It retains timeouts and retries and omits process crashes to isolate provider behavior. These rates describe this schedule only.

## Reproduce

Run `npm run provider` on Linux with Node 24 and the [Rattle toolchain](../../docs/rattle-setup.md). The runner checks aggregate agreement and writes JSON to stdout. See [recorded results](results.json) for both implementations. Run `npm test` for offline regression cases without Rattle.
