#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
home=${VIGIL_HOME:-"$HOME/.local/share/vigil-verified"}
rt="$home/upstream/rattle"
out="$PWD/build/agent"
mkdir -p "$out"
(
  cd implementations/rattle
  "$home/bin/bazel" build --jobs=1 --define checked=off --override_module=rattle="$rt" //:budget
  test -s bazel-bin/budget.theorem && test -s bazel-bin/budget.typing || exit 1
)
cat implementations/rattle/src/lib.rt benchmarks/agent/bridge.rt > "$out/main.rt"
cd "$rt"
libs=core,os,access,heap,global,alloc,std
args=()
for c in ${libs//,/ }; do args+=("$c=bazel-bin/library/$c/$c.rti"); done
build/rattle build --unproved --crate-name gate --output "$out/gate" \
  --library-crates "$libs" "${args[@]}" "gate=$out/main.rt,core,std"

if [[ ${1:-} == breaker ]]; then
  root="$(dirname "$(dirname "$out")")"
  (
    cd "$root/implementations/rattle"
    "$home/bin/bazel" build --jobs=1 --define checked=off --override_module=rattle="$rt" //breaker:breaker
    test -s bazel-bin/breaker/breaker.theorem
    test -s bazel-bin/breaker/breaker.typing
  )
  cat "$root/implementations/rattle/breaker/src/lib.rt" "$root/benchmarks/breaker/bridge.rt" > "$out/breaker.rt"
  build/rattle build --unproved --crate-name breaker --output "$out/breaker" \
    --library-crates "$libs" "${args[@]}" "breaker=$out/breaker.rt,core,std"
fi
