import { setImmediate as tick } from 'node:timers/promises';
import { runtime, limit, width, calls } from './runtime.ts';

type Runtime = ReturnType<typeof runtime>;
export function counters() {
  return {
    approved: 0,
    denied: 0,
    falseDenials: 0,
    afterExhaustion: 0,
    allowedAfterExhaustion: 0,
    timeouts: 0,
    retries: 0,
    retryDenied: 0,
    falseRetryDenials: 0,
    overBudgetJobs: 0,
    excessCents: 0,
    maxBill: 0,
    charges: 0,
    billed: 0,
    recorded: 0,
    unresolved: 0,
    verifiedJobs: 0,
  };
}
type Offer = { shop: number; price: number };
export async function job(
  store: Runtime,
  n: number,
  stats: ReturnType<typeof counters>,
  latencies: number[],
  crash = false,
  checkpoint?: (wave: number, beforeRetry: boolean) => Promise<void>,
) {
  let best: Offer | undefined;
  let verified: Offer | undefined;
  // Each wave verifies the best offer seen so far while searching new stores.
  for (let start = 0; start < calls; start += width) {
    const begin = performance.now();
    const { billed } = store.bill(n);
    let committed = billed;
    const batch: {
      id: number;
      cost: number;
      shop: number;
      check: Offer | undefined;
      timeout: boolean;
    }[] = [];
    for (let slot = 0; slot < width; slot++) {
      const index = start + slot;
      const id = n * calls + index;
      const cost = 3 + ((id * 17 + n * 3 + Math.floor(id / 7)) % 5);
      const check = slot === 0 ? best : undefined;
      const shop = check?.shop ?? index;
      const timeout = id % 13 === 2;
      const ok = await store.admit(n, id, cost);
      if (billed >= limit) {
        stats.afterExhaustion++;
        if (ok) stats.allowedAfterExhaustion++;
      }
      if (!ok) {
        stats.denied++;
        if (committed + cost <= limit) stats.falseDenials++;
        latencies.push(performance.now() - begin);
        continue;
      }
      stats.approved++;
      // A recovered reservation may already be on the provider's books.
      if (!billed || !store.alreadyBilled(id)) committed += cost;
      batch.push({ id, cost, shop, check, timeout });
    }
    const dispatch = async (call: (typeof batch)[number], retry: boolean) => {
      const { id, cost, shop, check, timeout } = call;
      await tick();
      store.charge(n, id, cost);
      if (crash) process.kill(process.pid, 'SIGKILL');
      await tick();
      if (timeout && !retry) {
        stats.timeouts++;
        return false;
      }
      const offer = { shop, price: 100 + ((shop * 37 + n * 19) % 97) };
      if (check) {
        if (check.price === offer.price && (!verified || offer.price < verified.price))
          verified = offer;
      } else if (!best || offer.price < best.price) best = offer;
      store.receipt(n, id, cost);
      latencies.push(performance.now() - begin);
      return true;
    };
    const results = await Promise.all(batch.map((c) => dispatch(c, false)));
    if (checkpoint && results.includes(false)) await checkpoint(start / width + 1, true);
    const retries = [];
    let retryCommitted = results.includes(false) ? store.bill(n).billed : 0;
    for (const [i, ok] of results.entries()) {
      if (ok) continue;
      const c = batch[i];
      if (await store.admit(n, c.id, c.cost)) {
        stats.retries++;
        retries.push(c);
        if (!store.alreadyBilled(c.id)) retryCommitted += c.cost;
      } else {
        stats.retryDenied++;
        if (store.alreadyBilled(c.id) || retryCommitted + c.cost <= limit)
          stats.falseRetryDenials++;
        latencies.push(performance.now() - begin);
      }
    }
    await Promise.all(retries.map((c) => dispatch(c, true)));
    if (checkpoint) await checkpoint(start / width + 1, false);
  }
  const { billed, charges } = store.bill(n);
  const { spent, held } = store.ledger(n);
  stats.billed += billed;
  stats.recorded += spent;
  stats.unresolved += held;
  stats.charges += charges;
  stats.maxBill = Math.max(stats.maxBill, billed);
  if (billed > limit) {
    stats.overBudgetJobs++;
    stats.excessCents += billed - limit;
  }
  if (verified) stats.verifiedJobs++;
}
