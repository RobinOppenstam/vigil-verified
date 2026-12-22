import test from 'node:test';
import assert from 'node:assert/strict';
import { trial } from './run.ts';

test('retries with and without provider deduplication', async () => {
  const control = await trial('robust', 'control', 10);
  const broken = await trial('robust', 'ignoreKey', 10);
  assert.equal(control.billedCents, control.ledgerCents);
  assert.equal(control.charges, control.approved);
  assert.equal(broken.ledgerCents, control.ledgerCents);
  assert.equal(broken.duplicates, control.retries);
  assert.equal(broken.charges, control.charges + control.retries);
  assert(broken.providerOver > 0);
  assert.equal(broken.ledgerOver + broken.mismatchedReceipts, 0);
});

test('extra cent is charged once per job, including a retried first call', async () => {
  const r = await trial('robust', 'overcharge', 10);
  assert.equal(r.billedCents - r.ledgerCents, 10);
  assert.equal(r.unbalanced, 10);
  assert.equal(r.mismatchedReceipts, 10);
  assert.equal(r.excessCents, r.providerOver);
  assert.equal(r.maxBill, 101);
  assert.equal(r.ledgerOver + r.conflictingReceipts, 0);
});

test('a contradictory second receipt changes neither settlement nor the bill', async () => {
  const r = await trial('robust', 'conflict', 10);
  assert.equal(r.mismatchedReceipts, 10);
  assert.equal(r.conflictingReceipts, 10);
  assert.equal(r.charges, r.approved);
  assert.equal(r.unbalanced + r.openCents + r.providerOver, 0);
});
