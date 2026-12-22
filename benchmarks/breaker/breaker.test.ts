import assert from 'node:assert/strict';
import test from 'node:test';
import { trial } from './run.ts';

test('healthy provider retains throughput and never freezes', async () => {
  for (const interval of [1, 5] as const) {
    const r = await trial('robust', 'control', interval, 10);
    assert.equal(r.freezes + r.blockedProposals + r.openCents + r.providerOver, 0);
    assert.equal(r.verifiedJobs, 10);
  }
});

test('late reconciliation detects duplicates after damage', async () => {
  const early = await trial('robust', 'ignoreKey', 1, 10);
  const late = await trial('robust', 'ignoreKey', 5, 10);
  assert.equal(early.freezes, 10);
  assert.equal(early.duplicates, 10);
  assert.equal(early.providerOver, 0);
  assert(early.extraAtFreeze > 0);
  assert(late.providerOver > 0);
  assert(late.extraAtFreeze > early.extraAtFreeze);
});

test('receipt alarm stops further admissions and preserves unresolved holds', async () => {
  const over = await trial('robust', 'overcharge', 5, 20);
  const conflict = await trial('robust', 'conflict', 5, 20);
  for (const r of [over, conflict]) {
    assert.equal(r.rejectedReceipts, 20);
    assert.equal(r.waves[1], 20);
    assert.equal(r.approved, 80);
    assert.equal(r.providerOver, 0);
    assert(r.stoppedRetries > 0);
  }
  assert(over.openCents > conflict.openCents);
  assert.equal(over.extraAtFreeze, 20);
  assert.equal(conflict.extraAtFreeze, 0);
});
