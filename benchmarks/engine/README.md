# Spending engine repair

Primary endpoint fixed before capture. Compare first-pass success on three separate single-fault variants of a Rattle engine. Pair one failing example with one failed proof clause per variant. Each independent session gets one replacement expression in one of three predicates, with no access to test files or contracts beyond its diagnostic. Require all 68 replay events and every checked rule to pass. Count invalid edits and build failures separately. No replacements. Use the same pinned model and reasoning effort as the earlier repair pilot.

## Result

All six submissions passed on their first attempt. Within each pair the edits were identical. The [three faulty variants](tasks.mjs) failed both the original replay and their respective contract checks.

| Fault | Failing traces out of four | Test hint, CLI seconds | Proof hint, CLI seconds |
| --- | ---: | ---: | ---: |
| Accept skipped receipt numbers | 3 | 6.885 | 7.173 |
| Block refunds after closure | 4 | 8.674 | 7.296 |
| Reject receipts from a previous period | 2 | 9.044 | 7.293 |

Codex CLI requested gpt-6.3-astra with medium reasoning in six ephemeral sessions. Each returned one message with no tools. The [submissions](submissions.json) include token counts and generation time including CLI startup. [Scores](scores.json) record the original run. The unproved runtime compiled in 31–34 ms for the six edits. Runtime totals include compilation and execution. Separate checked builds took 259–2,080 ms with warm dependencies and possible cache reuse. These timings cannot establish a speed advantage. No monetary cost was reported.

## What all 68 events missed

After scoring, we deliberately restricted closed requests to full refunds. That variant passed all four original traces. Rattle rejected the `available` clause because a positive refund up to the remaining payment must be permitted. The [five-event regression](traces.mjs) now reserves 12, closes at 9, refunds 4, retries that receipt and refunds the remaining 5. The faulty rule first diverges at event three, leaving 9 paid instead of 5. This extra control was introduced after the agent trial and is scored separately.

## Scope

The [Rattle engine](engine.rt) processes overlapping reservations serially. The driver selects one book per period and one slot per request ID within that period. The fixture uses A, B and C across two periods. A rollover switches the active book while preserving the old book for reconciliation. Late receipts affect only the original period. Captures draw down holds, finalization releases the unused balance and refunds restore room in the original book. A rejected event consumes no sequence number. Missing receipts must be retried in order.

The [traces](traces.mjs) specify expected decisions by hand. A separate BigInt calculation derives each book's spend and holds from accepted events. Replay compares both books and the affected slot after every event. The checked build covers the reservation guard and [three decision rules](rules.rt). State updates, routing, rollover and storage are outside that proof. This simulation exercises no real payments, parallel writes or persistence.

## Reproduce

Run `npm run engine` with the [Rattle prerequisites](../README.md#reproduce). It runs the controls, all six reviewed edits and the extra refund regression. Set `BENCH_OUT` for a separate output directory. Run `npm test` for offline fixture and edit checks.

Optional live capture consumes quota. Run `node benchmarks/pilot/capture.mjs --engine` and keep the printed directory private. Extract the responses with `node benchmarks/repair/collect.mjs DIRECTORY --engine`. Review generated code before running it. The one-line edit check is a scoring constraint. The replay uses only the reviewed submissions.
