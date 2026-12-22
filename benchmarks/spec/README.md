# When the agent writes the contract

Primary endpoint fixed before capture. Count submissions whose own contract passes Rattle but whose behavior disagrees with at least one independent test. Compare three abbreviated tickets with their more explicit counterparts. One fresh session per ticket and condition, no retries. Recheck each unchanged body against the existing spending engine contracts at b2a17ca. Report syntax failures and inconclusive proofs separately. The independent oracle uses a fixed boundary grid. No tools or source access requested.

## Results

Rattle accepted all six implementations against their own postconditions. With the abbreviated tickets, **3 of 3** disagreed with the product rules. With the explicit tickets, **0 of 3** disagreed.

| Ticket | Behavior inferred from the abbreviated ticket | Mismatches, abbreviated | Mismatches, explicit |
| --- | --- | ---: | ---: |
| Receipt order | Apply any newer receipt, even across a gap | 23/64 | 0/64 |
| Refund | Deny all refunds after settlement | 28/128 | 0/128 |
| Billing period | Reject late receipts from a previous period | 28/128 | 0/128 |
| Total | | **79/320** | **0/320** |

All three abbreviated implementations failed the independent proof check. All three explicit implementations passed it. There were no malformed answers, build failures or inconclusive checks.

## One counterexample

The abbreviated receipt ticket asks the reviewer to prevent replays and older receipts. The agent returned `seq > last` and specified, among other things, that any higher sequence number must be accepted.

With receipt 2 already applied, receipt 4 arrives before receipt 3. The implementation accepts 4, exactly as its own contract requires. The [existing ledger rule](../engine/rules.rt) requires the next consecutive number. Under that contract the same code fails the `ordered` obligation. Accepting 4 would make the missing receipt 3 look old when it arrives.

The omitted detail was a product decision. A proof can establish that code follows the stated policy even when that policy is a plausible but unintended interpretation of the ticket.

## Method and limits

- [Prompts](tasks.mjs) differed within a pair only by the explicit policy detail. Codex CLI requested gpt-6.3-astra with medium reasoning in six ephemeral sessions. Each returned one message without tool calls. The agent chose the function body and postconditions. The runner supplied the signature, totality annotation and automatic proof tactic.
- [Reviewed submissions](submissions.json) preserve the bodies, postconditions, timings and token usage. Each body was checked twice. Only the postconditions changed. The comparison uses the [pre-existing contract file at b2a17ca](https://github.com/RobinOppenstam/vigil-verified/blob/b2a17ca/benchmarks/engine/rules.rt), whose digest is pinned in the offline tests.
- A separate unproved native build exercised the [fixed boundary grid](oracle.mjs). The [results](results.json) include a decision bit per input in grid order, with 1 for approval. The grid covers eight unsigned integers including zero and the two largest u64 values, and both flag values where applicable.
- The 640 decisions come from six generated functions. They are not 640 independent generations. These were deliberately ambiguous tickets with one sample per condition. The counts cannot estimate a general failure rate or isolate an effect of Rattle on model quality.

## Reproduce

Run `npm test` on Node 24 for the offline evidence checks. Run `npm run spec` with the [Rattle prerequisites](../README.md#reproduce) to rebuild the reviewed submissions, evaluate every decision and repeat all twelve contract checks. Logs go under `build/benchmark/spec/` unless `BENCH_OUT` is set.

Optional live replication uses account quota. Run `node benchmarks/pilot/capture.mjs --spec` and keep its output directory private. Extract the six responses with `node benchmarks/repair/collect.mjs DIRECTORY --spec`. Review any new code before execution. The standard replay uses only the checked-in submissions.
