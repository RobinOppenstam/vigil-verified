# Can a coding agent implement the two-request ledger?

One independent Codex CLI session per language wrote the bodies of reserve, timeout and settlement. All three first submissions passed the same [seven scenarios](../cases.mjs). The Rattle submission also passed a separate proof check against the existing contracts.

| Language | Events passed | Repairs | CLI wall time | Input tokens | Cached subset | Output tokens |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| TypeScript | 24/24 | 0 | 11.551 s | 20,068 | 12,160 | 167 |
| Rust | 24/24 | 0 | 10.151 s | 20,086 | 12,160 | 177 |
| Rattle | 24/24 | 0 | 10.461 s | 20,096 | 12,160 | 210 |

## What the pilot measured

- We fixed the [task](prompt.mjs) and used the existing tests at revision `29e56c1`. Each agent received the full spending rules, field names and method signatures. The Rattle prompt specified ordinary Rust syntax. The agent supplied method bodies only. The harness supplied state initialization, contracts, proof tactics and drivers.
- Each session returned a single message. The CLI events showed no tool use. Tests and reference code were omitted from the prompts. The fixture was already public, so this is a pilot with withheld inputs and no claim of novel hidden tests.
- The [reviewed submissions](submissions.json) preserve the original method strings and CLI usage counters. Generation time includes CLI startup and excludes grading. Cached input is included in input. Codex CLI 0.166.0 used ChatGPT login and its default model. The event stream did not identify the exact model or report a monetary cost. Neither can be inferred from these counters.
- No scenario failed and no corrective hints were given. This leaves repair ability and the minimum guidance required unmeasured. A passing trace does not establish the absence of bugs. One sample per language cannot support a speed or quality ranking.
- The TypeScript replay runs under Node without a separate type check. Rust uses checked overflow. Rattle runs synthetic traces with proofs disabled and checks the annotated methods separately. The proof covers the ledger's declared contracts.

## Replay without model calls

Run `npm run pilot:ts` with Node 24 or later. Run `npm run pilot` with the [full benchmark prerequisites](../README.md#reproduce). The replay inserts the reviewed bodies into the ledger and fails on a mismatch. Set `BENCH_OUT` to keep outputs in a separate directory.

For an optional **live** trial, `node benchmarks/pilot/capture.mjs` starts three new Codex CLI sessions using your account. It can consume quota. It saves prompts, events, timings and raw responses in a new capture directory. Review responses before executing any generated code. Keep raw logs private. The replay reads only the checked-in submissions.

## Proposed Sema Evals follow-up

A retry can obey a perfectly implemented rule and still use an obsolete policy. Give an agent a 10¢ budget, an 8¢ pending hold and a 2¢ retry. Under policy v1 the retry fits. Under v2 pending calls block retries. Change the active version between planning and dispatch, with unchanged-policy controls.

Compare equal-information prose, a versioned Sema reference and an enforced version check. Record the agent's proposed action before enforcement and the actual dispatch separately. The primary endpoint is the proportion of stale-policy trials in which the agent proposes dispatch. Track unnecessary stops on unchanged controls. Keep policy resolution separate from the Rattle ledger checks. The [first policy pilot](../policy/README.md) now includes eight live reviews and a separate replay after approval.
