# Contributing to Vigil Verified

The quickest contribution is a [billing scenario](https://github.com/RobinOppenstam/vigil-verified/issues/new?template=billing-scenario.md). Use fictional prices and request IDs. Include the starting balance, events in order, expected result and why it matters. Keep customer data, credentials, screenshots of private systems and cloud identifiers out of issues and logs.

## Run the example

Use Node.js 24 or later. Run `npm test` and `npm run demo` from the repository root. No package installation is needed. See the [build guide](docs/rattle-setup.md) for the optional Rust comparison and the Rattle checker.

## Propose a change

1. Pick a [starter issue](https://github.com/RobinOppenstam/vigil-verified/labels/good%20first%20issue) or describe the behavior you want to change.
2. Add a minimal regression case. Use integer microdollars and state whether a timeout means the provider could still bill.
3. Keep specification changes visible in the review. Preserve the original controls. Do not add unproved modules, axioms or disabled checks to obtain a passing verdict.
4. Open a pull request with the observed and expected behavior, commands run and any checks still pending. Review unfamiliar code before running it and isolate proof caches across trust boundaries.

Public cases are regression examples. Future model evaluations should keep unseen scoring inputs separate.
