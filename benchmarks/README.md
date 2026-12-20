# What slips past the timeout demo?

Change `<=` to `<` and the retry still gets denied. The demo looks fine. A customer with exactly enough credit now gets denied too.

We introduced [six bugs](variants.mjs), one at a time, into a two-request ledger. The demo caught two. The [seven scenarios](cases.mjs) caught all six in each runtime. The separate Rattle proof check accepted the original and rejected all six changes.

| Injected bug | Timeout demo | Failing scenarios out of 7 in each runtime | Rattle proof obligation violated |
| --- | --- | ---: | --- |
| Deny an exact fit | Missed | 2 | A positive request that fits must succeed |
| Ignore pending holds | Caught | 3 | Approved spending must fit |
| Wrap the total at 64 bits | Missed | 1 | Approved spending must fit |
| Release a hold on timeout | Caught | 2 | Timeout must preserve state |
| Accept a second receipt for A | Missed | 1 | An open hold is required, spending must fit and addition must be safe |
| Reuse request ID A | Missed | 1 | Approval requires an unused ID |

The overflow case leaves one unit available and asks for two. Adding the requested amount to the existing hold wraps to zero in the broken guard. Only that scenario exposed this bug at runtime.

## Reproduce

Run from the repo root with Node 24 or later. The TypeScript replay has no dependencies.

```sh
npm run benchmark:ts
```

For all three runtimes and the proof check, install rustc and [prepare and bootstrap or import Rattle](../docs/rattle-setup.md). Set `RUSTC` to an absolute compiler path if needed.

```sh
npm run benchmark
```

The runner prepares Rattle's runtime libraries and uses one Bazel job by default. Generated sources, build logs, replay output and proof diagnostics go under `build/benchmark/`. Set `BENCH_OUT` to redirect them. Each run compares its report with [results.json](results.json). The TypeScript command skips proof results.

## How to read the results

- Each of 24 events has a handwritten expected return value, settled spend and holds A and B, in that order. Amounts are integer microdollars. The demo score uses only the four events in `timeout-retry`. The full score includes those events. Each bug counts once per score.
- The runner compares every output line across the three runtimes. The report records the first difference from expectations per failing scenario, with event numbers starting at one. The baseline must pass every event.
- [TypeScript](ledger.ts) uses the [reference decision](../examples/budget.ts). Rust and Rattle share the [decision](../implementations/rattle/src/lib.rt) and [ledger](../implementations/rattle/ledger/src/lib.rt) bodies. The runner combines them, removes the example tests and adds a mutable timeout wrapper so a mistaken write can be tested. The original timeout method takes a read-only reference.
- Runtime builds omit contracts. Rust enables overflow checks. Rattle uses `--unproved` for synthetic replays. A separate checked build keeps the contracts fixed and runs without the scenarios. Rejection requires a named proof goal and a diagnostic that the goal does not follow. Build failures or inconclusive checks stop the run.
- These are six known faults chosen alongside the tests. The results measure coverage of this fixture. They cannot rank languages or coding agents. The proof covers a serialized model with two IDs. Storage, concurrency and provider behavior remain outside it.
