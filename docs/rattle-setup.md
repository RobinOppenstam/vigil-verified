# Rattle build and transfer

The [upstream guide](https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/README.md) estimates four to six hours for bootstrap on 12 cores with 32 GiB RAM. Ordinary development uses less. Choose x86-64 Linux with AVX2. Allow space for both source and Bazel downloads. In WSL check free space on the Windows drive that stores the virtual disk too.

## On the development machine

From the repository root, with Git, gcc, curl, Bash and GNU coreutils available, run

```sh
infrastructure/rattle prepare
infrastructure/rattle analyze
npm test
```

Preparation uses a dedicated checkout and a checksum-pinned Bazelisk under `~/.local/share/vigil-verified`. Set `VIGIL_HOME` to an absolute path to change it. Analysis downloads dependencies and checks Bazel targets without compiling Rattle or checking contracts. Set `VIGIL_JOBS=1` to reduce Bazel parallelism. This does not limit bootstrap memory.

With Node 24 and a Rust compiler, run `node infrastructure/check-decisions.mjs`. Set `RUSTC` to the compiler path if needed. This checks the Rust-compatible function body against the TypeScript reference, including boundary values, and requires two deliberately broken variants to disagree. It strips the contracts. It cannot validate Rattle syntax or prove anything.

## On a fresh trusted builder only

Use a normal user with the prerequisites above plus build-essential, ca-certificates, Python 3, unzip and GNU time. Copy the infrastructure/rattle script into the same repository layout with implementations/rattle, or use the same checkout. No provider keys or private source are required on the builder.

```sh
infrastructure/rattle bootstrap
```

This installs an isolated rustup, uses the nightly pinned by upstream, runs all bootstrap stages including the stage 4/5 comparison, and runs the checked cat example. A previous build directory requires a separate fresh VIGIL_HOME. Preserve bootstrap.log and build.time from there. GNU time reports maximum process RSS, not the simultaneous total across processes. A failed smoke test leaves the compiler on the builder for diagnosis.

### Lower-memory experiment

On a dedicated 8-vCPU Linux builder (CPU IDs 0–7) with 16 GiB physical RAM and 24 GiB swap already enabled, the optional command is

```sh
VIGIL_LOW_MEMORY=1 VIGIL_JOBS=2 infrastructure/rattle bootstrap
```

This allows a trial below the upstream RAM recommendation. It checks for at least 14 GiB visible memory and 20 GiB free swap, limits Cargo and the reference compiler to three parallel jobs and binds the build to four logical CPUs for stages that use `nproc`. Neither CPU affinity nor job counts impose a hard limit on memory. Swap can slow compilation substantially. This option makes no changes to the host swap configuration. Check `free -h` and `vmstat 5` during the run and retain logs even on failure. Never pass cloud credentials to the build.

## Bring the compiler back

Copy the builder's export directory over authenticated SSH. Verify the builder identity separately. A checksum alone cannot make a hostile build trustworthy. Never reuse another host's proof or build caches.

```sh
scp -r "$BUILDER:.local/share/vigil-verified/export" "$HOME/.local/share/vigil-verified/incoming"
infrastructure/rattle import "$HOME/.local/share/vigil-verified/incoming"
infrastructure/rattle verify
```

Use a new incoming directory for each transfer. Import checks the pinned revision and binary digest and refuses to overwrite an existing compiler. Verification runs the checked cat round trip, builds the budget target and changes the final comparison in an isolated copy. Inspect the negative log to confirm rejection for the exact-fit obligation. An unrelated failure is inconclusive.

The [decision](../implementations/rattle/src/lib.rt) covers one serialized request with unsigned 64-bit microdollar inputs. An approved amount must be positive and fit including pending holds. Every such amount must be approved. The mathematical contract uses unbounded sums. The implementation guards subtractions to avoid machine overflow. Atomic storage, dispatch, receipts and provider pricing remain outside this model.

Once the artifacts and logs are safely copied, destroy the temporary instance. Bound its lifetime independently in case the build or transfer stalls. Rattle is a [research preview](https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/docs/THREAT_MODEL.md). Keep the experiment isolated from production.
