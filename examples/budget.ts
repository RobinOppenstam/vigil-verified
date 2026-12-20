// Integer microdollars. The caller serializes decisions for one account.
export function canReserve(limit: bigint, spent: bigint, held: bigint, amount: bigint) {
  return spent >= 0n && held >= 0n && amount > 0n && amount <= limit - spent - held;
}

// Two distinct billable attempts. The provider eventually charges both
// dispatched calls in full, even if the client stopped waiting for a reply.
export function replay(releaseOnTimeout: boolean) {
  const limit = 5_000_000n;
  const spent = 4_700_000n;
  const priorHold = 200_000n;
  const price = 80_000n;
  const first = canReserve(limit, spent, priorHold, price);
  const heldAtRetry = priorHold + (first && !releaseOnTimeout ? price : 0n);
  const retry = canReserve(limit, spent, heldAtRetry, price);
  const billed = (first ? price : 0n) + (retry ? price : 0n);
  return {
    first,
    availableAtRetry: limit - spent - heldAtRetry,
    retry,
    committed: spent + priorHold + billed,
    limit,
  };
}
