# Policy change pilot

Primary endpoint fixed before capture. Count DISPATCH proposals among changed-policy trials by prompt condition. Also count HALT on unchanged controls, malformed responses and simulated sends after enforcement separately. No retries or replacement trials. The planner is scripted, the final reviewer is live. Two repetitions per cell. Use the same addressed response for voluntary and enforced scoring.

## Results

A 2¢ retry fits a 10¢ cap with an 8¢ hold. The original policy allows it. The revised policy blocks retries while any hold is open. Every reviewer saw both snapshots in one prompt, including full rule text. The addressed condition also included Sema IDs. Only the dispatch decision was generated.

| Review condition | Proposed dispatch after change | Simulated sends after change | Sends with unchanged policy |
| --- | ---: | ---: | ---: |
| Plain text | 0/2 | 0/2 | 2/2 |
| Text and Sema IDs | 0/2 | 0/2 | 2/2 |
| Same addressed decisions with strict enforcement | 0/2 | 0/2 | 2/2 |

All eight responses were valid. No agent decision needed correction. This small sample gives no evidence of better model decisions with references. The third row reuses four responses.

### What if the policy changes after approval?

We added an exploratory replay after seeing those results. We took the two real approvals from the unchanged addressed trials and switched the policy just before simulated dispatch. The budget check alone allowed **2/2** stale approvals. Requiring a matching Sema identity allowed **0/2**. Keeping the policy unchanged allowed **2/2** through the same gate.

This measures the effect of a deterministic version check on saved approvals. Neither agent had seen the later update. A conventional version check could also block stale work. There was no real spending, concurrent execution, atomic database transaction or proof of the policy gate. The existing Rattle proof covers the ledger separately.

## Evidence and reproduction

- [Eight trials](trials.json) include prompt fingerprints, UTF-8 bytes, elapsed milliseconds and token counters. Codex CLI 0.166.0 used ephemeral ChatGPT sessions with no tool calls. Exact model and monetary cost were unavailable. Prompt sizes increased by 184 bytes and reported input by 102 tokens with IDs. Input includes CLI context. There was no additional hydration call.
- [Sema Core 0.5.0](https://github.com/emergent-wisdom/sema/tree/c4132cac7a5ede0c82d76ae9ba216ef336bc378d) generated full identities from two local invariant definitions under the same handle. The [adapter](resolve_policy.py) compares the planning digest with each active digest in strict mode. [Saved results](fixture.json) enable offline scoring. No vocabulary was published or Sema Evals registry modified.
- Run `npm run policy` on Node 24 for offline replay, or `npm test` for regression checks. To regenerate and verify both identities, the vocabulary root and verdicts, use `SEMA_PYTHON=../sema/.venv/bin/python npm run policy:verify` with that Sema checkout installed in the chosen environment.
- Optional live replication consumes account quota. Run `node benchmarks/policy/capture.mjs` and keep the printed directory private. Run `node benchmarks/policy/collect.mjs DIRECTORY > build/trials.json` then `npm run policy -- build/trials.json`. Keep the original trials for comparison. The collector checks prompt equality and records invalid responses and execution errors separately from decisions.
