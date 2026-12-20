import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canReserve, replay } from './budget.ts';

test('a timeout does not cancel the first bill', () => {
  const broken = replay(true);
  assert.equal(broken.retry, true);
  assert.equal(broken.committed - broken.limit, 60_000n);
  const guarded = replay(false);
  assert.equal(guarded.first, true);
  assert.equal(guarded.retry, false);
  assert.equal(guarded.committed, 4_980_000n);
});

test('allow an exact fit and reject one microdollar more', () => {
  assert.equal(canReserve(100n, 70n, 20n, 10n), true);
  assert.equal(canReserve(100n, 70n, 20n, 11n), false);
});

test('reject nonpositive requests and inconsistent balances', () => {
  assert.equal(canReserve(10n, 0n, 0n, 0n), false);
  assert.equal(canReserve(10n, 0n, 0n, -1n), false);
  assert.equal(canReserve(10n, -1n, 0n, 1n), false);
  assert.equal(canReserve(10n, 0n, -1n, 1n), false);
  assert.equal(canReserve(10n, 9n, 2n, 1n), false);
});

test('preserve single-unit precision at the unsigned 64-bit boundary', () => {
  const max = (1n << 64n) - 1n;
  assert.equal(canReserve(max, max - 1n, 0n, 1n), true);
  assert.equal(canReserve(max, max, 0n, 1n), false);
});
