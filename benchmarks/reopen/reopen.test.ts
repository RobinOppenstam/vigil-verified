import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runtime } from '../agent/runtime.ts';
import { run } from './run.ts';
import { recovery } from './reconcile.ts';

test('SIGKILL at freeze, partial settlement and committed recovery', () => {
  const r = run('robust', 3);
  assert.equal(r.results.length, 8);
  assert.deepEqual(
    r.results.map((row: { resumed: number }) => row.resumed),
    [3, 3, 0, 0, 0, 0, 0, 0],
  );
});

test('late billing invalidates an earlier final snapshot and freezes are scoped to a job', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'vigil-reopen-test-'));
  const db = runtime(dir, 'robust');
  const audit = recovery(dir, 'robust');
  try {
    assert(await db.admit(0, 1, 60));
    const epoch = db.freeze(0);
    assert(await db.admit(1, 2, 60));
    await assert.rejects(db.admit(1, 1, 60), /Changed reservation/);
    audit.publish(0, epoch, true);
    db.charge(0, 1, 60);
    assert.equal(await audit.poll(0), false);
    assert(db.frozen(0));
    audit.publish(0, epoch, true);
    assert(await audit.poll(0));
    assert.equal(await audit.poll(0), false);
    assert.equal(db.ledger(0).spent, 60);
    assert.equal(db.ledger(1).held, 60);
    db.freeze(0);
    assert.equal(await audit.poll(0), false);
  } finally {
    audit.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
