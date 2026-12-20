# Vigil Verified

**An AI request times out. When is it safe to give the user their budget back?**

You have 10¢ left. A model call reserves 8¢ and times out. You hit retry. The provider can still bill both calls, turning 10¢ of available credit into 16¢ of charges.

I'm building a benchmark to see whether an AI coding agent can implement a spending rule and prove it in [Rattle](https://github.com/anthropics/rattle). The first challenge is getting the rule right. A guard that denies every request would never overspend.

**Current status** · Runnable TypeScript simulation with synthetic prices. Formal verification and model evaluations are planned. No production guarantees.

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

## What should the guard prove?

For a fresh request with a positive maximum charge, **allow it if and only if it fits** within the cap after subtracting spending and pending holds. A request that fits exactly must succeed. The [reference function](examples/budget.ts) uses integer microdollars and assumes serialized decisions for one account.

A timeout tells us the client stopped waiting. The provider may still charge for the work. Keeping the hold protects the cap but can leave a user waiting indefinitely. The next design question is what evidence should release that hold.

## Rattle experiment

The [first contract](implementations/rattle/src/lib.rt) is a draft. See the [setup guide](docs/rattle-setup.md) for local analysis, cross-checks and the separate compiler build.

## Roadmap

1. **Decision rule** · Check the Rattle contract against exact fits, arithmetic boundaries and deliberately broken implementations.
2. **Billing events** · Model reservations, settlement, cancellation and repeated receipts. Document assumptions about atomic storage and provider price ceilings.
3. **Coding-agent benchmark** · Freeze the rules, give TypeScript, Rust and Rattle implementations the same hidden scenarios and report failures, repair time and cost. Score proofs separately from tests.

## Bring a counterexample

[Suggest a billing scenario](https://github.com/RobinOppenstam/vigil-verified/issues/new?template=billing-scenario.md). A starting balance, a few events in order and the decision you expect are enough. Please use fictional data only.

Built in public by [Robin Oppenstam](https://github.com/RobinOppenstam) · Related projects [Vigil](https://github.com/hexitlabs/vigil) and [Sema Evals](https://github.com/RobinOppenstam/sema-evals).
