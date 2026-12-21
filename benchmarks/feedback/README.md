# Does the source of feedback change a repair?

Primary endpoint fixed before capture. Count first submissions that pass every runtime event and the unchanged Rattle contracts. Three pairs use the same three-fault starter. Each pair highlights one fault through either one failing trace or one failed proof clause. All receive the same full specification. Three additional traces are withheld. At most two submissions per session. Stop on complete success. For a failed repair, show the next available diagnostic of the assigned kind with the previous answer. If unavailable, stop and record the failure. No tools or replacement trials. Record time and CLI usage separately from grading.

## Results

All six sessions returned identical method bodies. They also matched the earlier [repair without diagnostic feedback](../repair/README.md). Each submission passed 53 events in 14 scenarios and the separate Rattle proof check on the first attempt. No second submission was needed.

| Feedback | First-pass success | Extra attempts | Total CLI time | Input tokens | Output tokens |
| --- | ---: | ---: | ---: | ---: | ---: |
| Failing test | 3/3 | 0 | 33.410 s | 61,273 | 603 |
| Failed proof clause | 3/3 | 0 | 33.083 s | 61,224 | 603 |

Each arm includes 36,480 cached input tokens. Times include CLI startup and exclude grading. The CLI reported no monetary cost. We requested gpt-6.3-astra with medium reasoning in six ephemeral Codex sessions. Each returned a single message without tool calls.

The three pairs vary the highlighted fault on **one task**. They do not establish a speed advantage or general equivalence. The specification alone may have been enough to reconstruct these short methods. This run tells us nothing about recovery after a failed first attempt.

## What changed between prompts?

The [paired prompts](task.mjs) share the original faulty code, method signatures and complete spending rules. The test arm receives the event sequence, expected output and observed output. The proof arm receives the method, goal name and failed clause. Only the diagnostic differs within a pair.

| Pair | Test observation | Proof requirement |
| --- | --- | --- |
| Reservation | A request for 5 was accepted with 7 spent against an 11-unit cap | Spending plus both holds must stay within the cap |
| Settlement | B could be reused after a zero-charge receipt | Settlement must preserve the used flags and cap |
| Timeout | B returned 0 while holding 5 | Timeout for B must report B's hold |

The [three additional traces](holdout.mjs) check reversed request order, a free receipt at the maximum unsigned amount, and repeated timeouts after partial billing. The broken starter failed all three plus the three diagnostic scenarios. See [grades](grades.json) and [reviewed submissions](submissions.json).

## Reproduce

With the [Rattle prerequisites](../README.md#reproduce), run `npm run feedback`. The runner checks the starter against the diagnostic evidence, executes synthetic traces with proofs disabled, and checks the contracts separately for every submission. It writes grades under `build/benchmark/feedback/` by default. Identical builds can reuse Bazel's cache. Run `npm test` for the offline evidence checks without Rattle.

For a new first round, `node benchmarks/pilot/capture.mjs --feedback` consumes account quota. Keep raw logs private. Run `node benchmarks/repair/collect.mjs DIRECTORY --feedback` to extract the six responses. Review all code before execution. Live capture does not automatically execute responses or issue follow-up calls. The replay grades only the recorded submissions.
