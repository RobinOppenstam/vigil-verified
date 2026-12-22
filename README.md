# Vigil Verified

[![Vigil Verified — Testing AI spending limits with formal proofs in Rattle](docs/assets/preview.png)](https://robinoppenstam.github.io/vigil-verified/)

**[Try provider faults](https://robinoppenstam.github.io/vigil-verified/#faults) · [Try a timeout](https://robinoppenstam.github.io/vigil-verified/) · [Read the report](https://robinoppenstam.github.io/vigil-verified/report.html) · [Download the PDF](https://robinoppenstam.github.io/vigil-verified/vigil-verified-v0.3.pdf)**

You have 10¢ left. An 8¢ API call times out. Is it safe to retry? If the provider bills both calls, you've spent 16¢.

Vigil Verified is an open benchmark for AI spending controls. **v0.3.0** brings together twelve experiments on coding agents, formal proofs, concurrency and crash recovery. The original agent pilot accompanies experiment 1. The Sema study is a separate follow-up. All charges are simulated.

Run `npm test` with Node 24 for offline checks. With Python 3 on Linux, try `npm run race:sqlite` or `npm run recovery:sqlite` without compiling Rattle. The [toolchain guide](docs/rattle-setup.md) covers checked builds.

## When can a frozen budget reopen?

[Experiment 12](benchmarks/reopen/README.md) killed workers before, during and after recovery. All 200 jobs with confirmed evidence resumed. All 600 uncertain jobs stayed frozen, including 100 with matching totals and wrong individual charges.

## Can a circuit breaker stop duplicate charges in time?

[Experiment 11](benchmarks/breaker/README.md) detected duplicate billing in all 625 affected jobs. Checking after every four proposals kept every bill within $1 on this schedule. Waiting for twenty proposals let 540 jobs exceed the cap.

## What if the provider ignores retry keys?

In [experiment 10](benchmarks/provider/README.md) the first job recorded 99¢ locally while the simulated provider billed $1.11. Both transactional implementations stayed within their local caps even when the provider double-billed retries. We also tested a one-cent overcharge and contradictory receipts.

## Can a shopping agent stay under $1?

[Experiment 9](benchmarks/agent/README.md) adds 100,000 simulated proposals per implementation. With four calls in flight, retries and process crashes, receipt-only accounting exceeded the limit in 2,500 of 2,500 jobs. Transactional TypeScript and the same runtime using Rattle each stayed within budget in every job.

## What if the worker dies after billing?

After two crashes the local ledger showed 8¢ spent. The simulated provider billed 8¢ when it honored the saved request key and 24¢ when it ignored it. [Inspect the seven crash points](benchmarks/recovery/README.md) or run `npm run recovery:sqlite` with Python 3 on Linux.

## Which bugs did the demo miss?

The timeout demo caught **2 of 6** deliberate bugs. Seven scenarios caught **6 of 6** in TypeScript, Rust and Rattle. Rattle also rejected all six against fixed contracts without running the scenarios. [See the comparison](benchmarks/README.md) or run `npm run benchmark:ts` with Node 24.

## Can an agent implement the ledger?

In a [first pilot](benchmarks/pilot/README.md), three independent sessions wrote the ledger methods in TypeScript, Rust and Rattle. All three passed 24 events on the first attempt. Rattle also checked the supplied contracts. Replay the saved TypeScript response with `npm run pilot:ts`.

## Can the agent repair code that already passes the tests?

Three deliberately broken ledgers passed all 24 original events. Four new scenarios exposed the same three faults in each language. Each agent repaired its ledger in one submission. Rattle flagged all three faulty methods before repair and accepted them afterwards. [Inspect the repairs](benchmarks/repair/README.md) or run `npm run repair:ts`.

## Does proof feedback improve a repair?

Three sessions saw a failing test. Three saw a failed Rattle proof clause. All six returned identical code and passed all 53 events plus the contracts on their first attempt. [Inspect the paired comparison](benchmarks/feedback/README.md) or run `npm run feedback` with Rattle installed.

## What happens after a billing period closes?

The [spending engine](benchmarks/engine/README.md) handles partial charges, refunds and late receipts across two periods. Six one-line repairs passed all 68 events and the checked rules. A separate faulty rule still passed every event while refusing partial refunds after closure. Rattle rejected it. Run `npm run engine` to reproduce the comparison and the new regression.

## What if the policy changes after approval?

All eight agent reviews made the correct decision when both policy snapshots were visible. In a separate replay, a policy change after approval left two retries within budget but no longer permitted. A strict Sema check blocked both. [Read the policy experiment](benchmarks/policy/README.md) or run `npm run policy`.

## What if two agents reserve at once?

Two 8¢ requests can both pass a check against the same 10¢ balance. Four of six simulated schedules overspent with a separate check and write. A conditional update and a checked transition with compare-and-swap both held the cap in 200 forced SQLite races each. [Read the race experiment](benchmarks/race/README.md) or run `npm run race:sqlite` with Node 24 and Python 3.

## Who checks the specification?

An agent wrote both code and contracts for three billing rules, once from short tickets and once from explicit requirements. Rattle accepted all six against their own contracts. Only the three explicit versions passed the existing product contracts. [Inspect the counterexamples](benchmarks/spec/README.md) or run `npm run spec`.

## Can an independent agent catch the wrong specification?

Separate code and contract authors let two of three faulty implementations through. Adding a critic reduced that to one. One rejection came from an incorrect requirement about zero refunds. [Inspect the three decisions](benchmarks/independent/README.md) or run `npm run independent:report` without Rattle.

## Replay the six-cent overspend

Start with a $5.00 cap, $4.70 spent and $0.20 held for unrelated work. Each dispatched attempt eventually costs $0.08. Only the timeout policy changes.

| Event | Release on timeout | Keep the hold |
| --- | ---: | ---: |
| Available before the first call | $0.10 | $0.10 |
| Available after it times out | $0.10 | $0.02 |
| Retry decision | Allow | Deny |
| Total committed after billing, including the unrelated hold | **$5.06** | **$4.98** |

Run with Node.js 24 or later. No dependencies, API keys or provider calls.

```sh
git clone https://github.com/RobinOppenstam/vigil-verified.git
cd vigil-verified
node examples/replay.ts
node --test examples/budget.test.ts
```

## What did the guard prove?

For a fresh request with a positive maximum charge, **allow it if and only if it fits** within the cap after subtracting spending and pending holds. A request that fits exactly must succeed. The [reference function](examples/budget.ts) uses integer microdollars and assumes serialized decisions for one account.

A timeout tells us the client stopped waiting. The provider may still charge for the work. Keeping the hold protects the cap but can leave a user waiting indefinitely. The next design question is what evidence should release that hold.

## Run the checks

With Node.js 24 and rustc, run `node infrastructure/check-decisions.mjs` to compare 50,627 cases. For the proof, follow the [toolchain setup](docs/rattle-setup.md) and run `infrastructure/rattle verify`. Rattle is a research preview. Keep deployments and real billing outside this experiment.

## Two-request ledger

The [ledger experiment](docs/ledger.md) follows two individual requests through timeout, retry and settlement. Run `infrastructure/rattle ledger` with the compiler installed to check both traces. The [v0.1.0 release](https://github.com/RobinOppenstam/vigil-verified/releases/tag/v0.1.0) covers the single-request rule.

## Roadmap

1. **Decision rule** · Complete for one request. [Read the evidence](docs/v0.1.md).
2. **Billing events** · Two slots checked. Explore durable updates, receipt reconciliation and more request IDs.
3. **Coding-agent benchmark** · Three paired one-line repairs tied. Explore changes spanning several functions and state transitions.

## Bring a counterexample

[Contribution guide](CONTRIBUTING.md) · [Open tasks](https://github.com/RobinOppenstam/vigil-verified/issues)

[Suggest a billing scenario](https://github.com/RobinOppenstam/vigil-verified/issues/new?template=billing-scenario.md). A starting balance, a few events in order and the decision you expect are enough. Please use fictional data only.

Built in public by [Robin Oppenstam](https://github.com/RobinOppenstam) · Related projects [Vigil](https://github.com/hexitlabs/vigil) and [Sema Evals](https://github.com/RobinOppenstam/sema-evals).
