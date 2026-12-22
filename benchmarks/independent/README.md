# Independent verification

## What slipped through?

| Review strategy | Wrong implementations allowed | Correct implementations blocked |
| --- | ---: | ---: |
| Single agent | 3/3 | 0/3 |
| Independent contract on original code | 2/3 | 0/3 |
| Separate code and contract authors | 2/3 | 0/3 |
| Separate authors plus critic | 1/3 | 0/3 |
| Existing product contracts | 0/3 | 0/3 |

All three abbreviated tickets produced incorrect behavior. All explicit tickets passed. Both sets of code gave identical decisions on the grid. The difference came from what the reviewers blocked. All proof checks were conclusive.

- **Receipt gaps slipped through every blind review.** The author and verifier both treated any newer receipt as acceptable. The critic noted that consecutive numbering was unspecified and abstained. The product requires receipt 3 before receipt 4.
- **Refunds were blocked for the wrong reason.** The author and verifier both denied refunds after settlement. The independent contract also required accepting a zero refund on an open payment. The implementation correctly rejected zero, causing proof failure. The critic proposed the same invalid expectation. The product contract instead caught the missing post-settlement refund.
- **The critic found a real period bug.** Both agents rejected a receipt from period 1 arriving in period 2. The critic proposed accepting it against its original reservation. The executable disagreed, and the product rule confirmed the critic's expectation.

The critic proposed two examples and abstained four times. Only one example exposed a product defect. See [per-ticket results](results.json). Each decision string follows the grid order with 1 for acceptance.

## Protocol fixed before capture

Reuse all six tickets and single-agent outputs from experiment 6. For each ticket run three fresh sessions. The author receives only the ticket and coding instructions. The verifier receives the same ticket and contract syntax without the implementation. The critic sees both responses and can propose one concrete counterexample. No session gets the oracle or prior scores. No retries.

Primary endpoint is the count of wrong implementations allowed through each gate, determined by a fixed 15-value input grid. Report blocked correct implementations and inconclusive proofs separately. Compare the original single-agent pair with the independent pair. To isolate the verifier, also apply the independent contracts to the original bodies. Check both sets of bodies against the existing product contracts. These are frozen project rules, with no claim of human authorship.

The adversarial gate combines the independent proof with a veto for a concrete disagreement between the critic's proposed outcome and the executable body. The gate never sees the oracle. Audit proposed outcomes separately against product rules. No veto on an abstention or an example that agrees with the body. Report invalid outputs separately.

## How to interpret the comparison

The six tickets cover receipt ordering, refunds and billing periods, each with a short and an explicit description. The single-agent condition reuses [the original submissions](../spec/submissions.json). The [18 new sessions](responses.json) were isolated from one another except that the critic received the new body and contract. All sessions used the same requested model, gpt-6.3-astra, at medium reasoning effort. They may share assumptions even when they cannot see each other's work.

- **Single** checks the original agent's code against its own postconditions.
- **Cross** holds that exact code constant and substitutes the new verifier's postconditions.
- **Independent** checks the new code-only author's submission against the separately written postconditions.
- **Adversarial** adds a veto when the critic's example contradicts the new executable. It receives no hidden answer key.
- **Reference** uses the [pre-existing project contracts](../engine/rules.rt) on the new code. This control has access to the intended policy. It is a check on the scoring method, not another blind reviewer.

The [oracle](oracle.mjs) uses 15 unsigned values including both ends of the range. It gives 225 decisions for each sequence ticket and 450 for each refund or period ticket. The two sets of bodies each run 2,250 grid decisions. An extra critic example is checked separately and excluded from those denominators. The grid defines the pilot labels. The reference proofs cover all inputs within these function signatures.

## Cost and scope

| Role | Sessions | CLI seconds | Input tokens | Output tokens |
| --- | ---: | ---: | ---: | ---: |
| Original author and verifier | 6 | 56.610 | 96,846 | 621 |
| Code-only author | 6 | 39.093 | 96,096 | 172 |
| Independent contract writer | 6 | 47.087 | 96,684 | 537 |
| Critic | 6 | 50.970 | 96,843 | 277 |

Each row includes 56,832 cached input tokens. Times sum CLI calls and exclude compilation and grading. No monetary cost was reported. The original sessions were captured separately. These are three tasks with paired descriptions and one sample per role and description. The decisions are correlated, and the counts do not estimate a general failure rate.

## Reproduce

Use Node 24 and run `npm run independent:report` for the saved comparison. Run `npm test` for offline checks, or `npm run independent` with the [Rattle prerequisites](../README.md#reproduce) for native executions and proof checks. The replay reuses a proof result only for identical source text in that run. It writes results to `build/benchmark/independent/results.json` by default.

The optional `node benchmarks/independent/capture.mjs` consumes account quota for 18 new CLI sessions. It keeps prompts, events and outputs under a fresh capture directory. Keep raw logs private and review generated code before execution. The replay only executes the checked-in submissions.
