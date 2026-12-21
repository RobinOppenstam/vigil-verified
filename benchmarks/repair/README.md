# One-shot repair

Fix the model to gpt-6.3-astra, medium reasoning, one independent session per language, one submission, no feedback or tools. The primary endpoint is passing all original and additional runtime traces. Report the Rattle contract check separately. Count malformed outputs and build failures separately. No replacement trials.

## What the original suite missed

Every faulty implementation passed all seven existing scenarios. We added four [withheld scenarios](cases.mjs) before capture. Three exposed bugs. The fourth checked that the final available unit could still be spent at the unsigned 64-bit limit.

| Fault | Observable failure | Failed Rattle clauses |
| --- | --- | --- |
| Ignore settled spend | With 7 spent against an 11-unit cap, the ledger approved another 5 | reserve bound and cost |
| Clear the used flag on a free receipt for B | B could reserve again | settle fixed |
| Report zero for B after any positive spending | A settled for 6 and B still held 5, but timeout returned 0 | on_timeout retry |

The checked build rejected all three methods in one pass without running the traces. The agents received the faulty methods and specification alone. No agent saw the proof diagnostics or test failures.

## Results

| Language | Starter scenarios passed | Repaired events passed | Generation time | Input tokens | Output tokens |
| --- | ---: | ---: | ---: | ---: | ---: |
| TypeScript | 8/11 | 39/39 | 10.600 s | 20,292 | 174 |
| Rust | 8/11 | 39/39 | 10.928 s | 20,339 | 201 |
| Rattle | 8/11 | 39/39 | 9.972 s | 20,349 | 201 |

Rattle accepted the repaired methods against the original contracts. Codex CLI 0.166.0 was explicitly asked for the same model and effort in three ephemeral sessions. Each input count includes 12,160 cached tokens and CLI context. Wall time excludes grading. ChatGPT login supplied no per-call monetary cost.

The [starters](task.mjs) derive from the previous pilot. Rust and Rattle received identical faulty method bodies and independently returned identical repairs. TypeScript ran under Node without a separate type check. The harness supplied the contracts and used separate runtime and proof builds. This single task measures repair given a detailed specification. It cannot rank languages or measure the benefit of showing proof feedback. The new scenarios are now public.

## Replay

Run `npm run repair:ts` with Node 24 or `npm run repair` with the [full prerequisites](../README.md#reproduce). The scorer checks the expected failures first, then runs the [reviewed repairs](submissions.json). No agent calls are needed.

For a new live capture, `node benchmarks/pilot/capture.mjs --repair` consumes account quota. Keep the printed directory private. Run `node benchmarks/repair/collect.mjs DIRECTORY` to validate prompts and extract submissions. Review generated code before execution. The replay only runs checked-in submissions.
