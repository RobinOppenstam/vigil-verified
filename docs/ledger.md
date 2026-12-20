# Two requests, one budget

The [Rattle ledger](../implementations/rattle/ledger/src/lib.rt) models a single account with two distinct billable attempts, A and B. A retry that could cost money gets a fresh ID. A duplicated delivery of the same request keeps its original ID. In this bounded model the boolean argument `second` selects A when false and B when true.

## Replay a timeout

Amounts below are cents for readability. The code uses integer microdollars.

| Event | Decision | Spent | A held | B held | Available |
| --- | --- | ---: | ---: | ---: | ---: |
| Open account | Start with 10¢ | 0 | 0 | 0 | 10 |
| Reserve A for 8¢ | Allow | 0 | 8 | 0 | 2 |
| Client times out | Keep A pending | 0 | 8 | 0 | 2 |
| Attempt B for 8¢ | Deny | 0 | 8 | 0 | 2 |
| Provider bills A for 8¢ | Settle | 8 | 0 | 0 | 2 |
| Same receipt arrives again | Ignore | 8 | 0 | 0 | 2 |
| Try to reuse A for 2¢ | Deny | 8 | 0 | 0 | 2 |
| Reserve B for 2¢ | Allow exact fit | 8 | 0 | 2 | 0 |

A denial leaves the ID unused. An accepted request consumes its ID permanently, including after settlement. A second checked trace reserves both slots, rejects an excessive charge, accepts a partial charge for B and closes A for zero after confirmed non-billing.

## Reproduce the checks

After [setting up Rattle](rattle-setup.md), run `infrastructure/rattle ledger`. It builds the decision and ledger targets, including the proof obligations in the two test functions. The traces use `prove!` at build time. No provider is contacted.

To see a failing check, change only `pending ≡ 80000` to `pending ≡ 0` in a disposable checkout. The timeout trace fails. The checker reported 80,000 microdollars pending on the 100,000-microdollar account. Restore the original assertion and repeat the check.

## What the contracts cover

The constructor starts empty. Each mutation assumes and preserves the bound **spent + A held + B held ≤ limit**. A fresh positive request that fits must succeed. A failed transition preserves every field. Settlement accepts at most the active hold, moves the actual charge into spending and clears only that hold. A timeout only reads state. It cannot release credit.

The caller must serialize transitions, assign IDs consistently, enforce each decision before dispatch and supply authoritative final receipts. The model cannot resolve an indefinitely missing receipt. It rejects excessive and conflicting charges without reconciling an actual provider invoice. Durable storage, multi-account isolation and unbounded IDs remain open work. Treat these as research results.
