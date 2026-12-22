import assert from 'node:assert/strict';
import { runtime } from '../agent/runtime.ts';
import { recovery } from './reconcile.ts';

export const cases = [
  'confirmed',
  'delayed',
  'stale',
  'provisional',
  'missing',
  'duplicate',
  'overcharge',
  'offset',
] as const;
function crash() {
  process.kill(process.pid, 'SIGKILL');
}

if (import.meta.main) {
  const [, , dir, phase, mode, count] = process.argv;
  assert(mode === 'rattle' || mode === 'robust');
  const db = runtime(dir, mode);
  const audit = recovery(dir, mode);
  const jobs = Number(count) * cases.length;
  const results = cases.map((scenario) => ({
    scenario,
    opened: 0,
    wrongOpens: 0,
    blockedChecks: 0,
    resumed: 0,
  }));
  const times: number[] = [];
  try {
    if (phase === 'freeze') {
      for (let n = 0; n < jobs; n++) {
        const scenario = cases[n % cases.length],
          id = 3 * n;
        const first = 30 + (n % 21);
        assert(await db.admit(n, id, first));
        db.charge(n, id, first - (scenario === 'offset' ? 1 : 0));
        db.receipt(n, id, first);
        assert(await db.admit(n, id + 1, 20));
        if (scenario !== 'missing')
          db.charge(n, id + 1, scenario === 'overcharge' || scenario === 'offset' ? 21 : 20);
        if (scenario === 'duplicate') db.charge(n, -id - 1, 20);
        const epoch = db.freeze(n);
        if (scenario !== 'delayed') audit.publish(n, epoch, scenario !== 'provisional');
        if (scenario === 'stale') db.freeze(n);
      }
      crash();
    }
    if (phase === 'midway') {
      assert(db.frozen(0));
      assert.equal(await db.admit(0, 2, 1), false);
      await audit.poll(0, crash);
      throw Error('Expected to die inside transaction');
    }
    if (phase === 'committed') {
      assert(db.frozen(0));
      assert.equal(db.ledger(0).held, 20);
      assert(await audit.poll(0));
      crash();
    }
    assert.equal(phase, 'verify');
    for (let n = 0; n < jobs; n++) {
      const row = results[n % cases.length];
      const good = row.scenario === 'confirmed' || row.scenario === 'delayed';
      const id = 3 * n;
      if (n === 0) {
        assert(!db.frozen(n));
        assert.equal(db.ledger(n).held, 0);
      } else {
        assert(db.frozen(n));
        assert.equal(await db.admit(n, id + 1, 20), false);
        assert.equal(await db.admit(n, id + 2, 1), false);
        row.blockedChecks += 2;
        if (row.scenario === 'delayed') {
          assert.equal(await audit.poll(n), false);
          assert(db.frozen(n));
          audit.publish(n, 1, true);
        }
        const start = performance.now();
        const opened = await audit.poll(n);
        if (opened) times.push(performance.now() - start);
        assert.equal(opened, !db.frozen(n));
      }
      assert.equal(await audit.poll(n), false);
      if (!db.frozen(n)) {
        row.opened++;
        if (!good) row.wrongOpens++;
      }
      assert.equal(db.frozen(n), !good);
      const { spent, held } = db.ledger(n);
      assert.equal(held, good ? 0 : 20);
      const remaining = 100 - spent - held;
      assert.equal(await db.admit(n, id + 2, remaining + 1), false);
      const resumed = await db.admit(n, id + 2, remaining);
      assert.equal(resumed, good);
      if (resumed) {
        row.resumed++;
        db.charge(n, id + 2, remaining);
        db.receipt(n, id + 2, remaining);
        assert.equal(db.bill(n).billed, 100);
      }
    }
    times.sort((a, b) => a - b);
    const quantile = (p: number) => Number(times[Math.ceil(times.length * p) - 1].toFixed(4));
    console.log(
      JSON.stringify({
        results,
        samples: times.length,
        p50ms: quantile(0.5),
        p95ms: quantile(0.95),
      }),
    );
  } finally {
    audit.close();
    db.close();
  }
}
