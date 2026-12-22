import test from 'node:test';
import assert from 'node:assert/strict';
import trials from './trials.json' with { type: 'json' };
import proof from './proof.json' with { type: 'json' };
import repeated from './repeated.json' with { type: 'json' };

const points = ['reserve_tx', 'reserved', 'marked', 'provider_tx', 'billed', 'settle_tx', 'settled'];
const select = (mode) => trials.filter((t) => t.mode === mode);
test('every recovery policy starts from the same seven durable states', () => {
  const initial = select('stable').map((t) => t.before);
  for (const mode of ['fresh', 'stable', 'wait']) {
    const runs = select(mode);
    assert.deepEqual(
      runs.map((t) => t.point),
      points,
    );
    assert.deepEqual(
      runs.map((t) => t.before),
      initial,
    );
  }
  assert.deepEqual(
    initial.map((s) => s.state),
    ['absent', 'reserved', 'pending', 'pending', 'pending', 'pending', 'done'],
  );
  assert.deepEqual(
    initial.map((s) => s.billed),
    [0, 0, 0, 0, 8, 8, 8],
  );
  assert.deepEqual(
    initial.map((s) => s.held),
    [0, 8, 8, 8, 8, 8, 0],
  );
});

test('only the fresh-key policy hides charges from the settled ledger', () => {
  for (const { mode, point, after } of trials) {
    const blocked = mode === 'wait' && ['marked', 'provider_tx', 'billed', 'settle_tx'].includes(point);
    const double = mode === 'fresh' && ['billed', 'settle_tx'].includes(point);
    assert.equal(after.held, blocked ? 8 : 0);
    assert.equal(after.spent, blocked ? 0 : 8);
    assert.equal(after.state, blocked ? 'pending' : 'done');
    assert.equal(after.billed, after.charges * 8);
    if (!blocked) assert.equal(after.billed, double ? 16 : 8);
  }
});

test('provider deduplication determines the bill after repeated crashes', () => {
  assert.deepEqual(
    repeated.stable.map((s) => s.billed),
    [8, 8, 8],
  );
  assert.deepEqual(
    repeated.ignored.map((s) => s.billed),
    [8, 16, 24],
  );
  for (const runs of Object.values(repeated))
    assert.deepEqual(
      runs.map((s) => s.spent),
      [0, 0, 8],
    );
});

test('proof requires a confirmed final receipt', () => {
  assert.equal(proof.proof.verdict, 'accepted');
  assert.equal(proof.control.verdict, 'rejected');
  assert.ok(proof.control.goals.includes('returns-clause-finality'));
});
