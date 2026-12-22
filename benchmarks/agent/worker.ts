import { runtime, type Mode } from './runtime.ts';
import { job, counters } from './loop.ts';
const [, , dir, mode, first, count, action] = process.argv;
const store = runtime(dir, mode as Mode);
const stats = counters();
const ms: number[] = [];
try {
  if (action === 'resume') {
    const { billed, charges } = store.bill(Number(first));
    const { spent, held } = store.ledger(Number(first));
    if (
      charges !== 1 ||
      billed <= 0 ||
      spent !== 0 ||
      (mode === 'naive' ? held !== 0 : held <= billed)
    )
      throw Error('Unexpected state after crash');
  }
  const start = performance.now();
  for (let i = 0; i < Number(count); i++)
    await job(store, Number(first) + i, stats, ms, action === 'crash');
  process.stdout.write(JSON.stringify({ stats, ms, elapsed: performance.now() - start }));
} finally {
  store.close();
}
