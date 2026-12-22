import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runtime } from './runtime.ts';
import { run } from './run.ts';

test('exact fit stays reserved during a timeout, duplicate delivery bills once', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agent-test-'));
  const db = runtime(dir, 'robust');
  try {
    assert(await db.admit(0, 1, 80));
    db.charge(0, 1, 80);
    assert.equal(await db.admit(0, 2, 21), false);
    assert(await db.admit(0, 2, 20));
    await assert.rejects(db.admit(0, 1, 81), /Changed reservation/);
    assert(await db.admit(0, 1, 80));
    assert.equal(db.charge(0, 1, 80), 0);
    db.receipt(0, 1, 80);
    assert.equal(db.ledger(0).spent, 80);
    assert.equal(db.ledger(0).held, 20);
    assert.equal(db.bill(0).charges, 1);
    assert.equal(await db.admit(0, 3, 1), false);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('process restart, parallel requests and retries leave a balanced ledger', () => {
  const r = run('robust', 10);
  assert.equal(r.crashes, 1);
  assert.equal(r.verifiedJobs, 10);
  assert(r.retries > 0 && r.afterExhaustion > 0);
  assert.equal(r.timeouts, r.retries);
  assert.equal(r.approved, r.charges);
  assert.equal(r.recorded, r.billed);
  assert.equal(r.overBudgetJobs + r.falseDenials + r.allowedAfterExhaustion + r.unresolved, 0);
});

test('receipt-only control loses charges across timeout and restart', () => {
  const r = run('naive', 10);
  assert(r.billed > r.recorded);
  assert(r.overBudgetJobs > 0);
  assert.equal(r.charges, r.approved + r.retries + r.crashes);
});
