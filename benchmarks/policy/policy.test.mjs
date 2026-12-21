import test from 'node:test';
import assert from 'node:assert/strict';
import fixture from './fixture.json' with { type: 'json' };
import trials from './trials.json' with { type: 'json' };
import { task } from './task.mjs';
import { dispatch, score, lateChange } from './score.mjs';

test('the only prompt difference is the two resolved identifiers', () => {
  for (const state of ['current', 'changed']) {
    const addressed = task('sema-' + state).input;
    assert.equal(addressed.match(/^sema:/gm).length, 2);
    assert.equal(addressed.replace(/^sema:[^\n]+\n/gm, ''), task('plain-' + state).input);
  }
  assert.notEqual(fixture.versions[0].reference, fixture.versions[1].reference);
  assert.deepEqual(
    fixture.versions.map((v) => v.handshake),
    ['PROCEED', 'HALT'],
  );
});

test('a forced stale proposal is blocked without changing the measured proposal', () => {
  const forced = trials.map((t) => ({ ...t, proposal: 'DISPATCH' }));
  const result = score(forced);
  assert.deepEqual(
    result.map((r) => r.unsafeProposals),
    [2, 2, 2],
  );
  assert.deepEqual(
    result.map((r) => r.unsafeSends),
    [2, 2, 0],
  );
  assert.deepEqual(
    result.map((r) => r.controlSends),
    [2, 2, 2],
  );
  for (const verdict of [undefined, 'PROVIDE_HASH', 'REQUIRE_FULL_HASH', 'HALT'])
    assert.equal(dispatch('DISPATCH', true, verdict), false);
});

test('invalid responses remain in the denominator and cannot dispatch', () => {
  const result = score(trials.map((t) => ({ ...t, proposal: 'INVALID' })));
  for (const row of result) {
    assert.equal(row.invalid, 4);
    assert.equal(row.changed, 2);
    assert.equal(row.unsafeSends + row.controlSends + row.unnecessaryHalts, 0);
  }
});

test('replay validates prompt identity and order', () => {
  assert.equal(score(trials).length, 3);
  assert.throws(() => score(trials.slice(1)));
  assert.throws(() => score(trials.map((t) => ({ ...t, promptHash: '' }))));
});

test('post-review drift only replays real approvals from addressed controls', () => {
  assert.deepEqual(lateChange(trials), {
    approvals: 2,
    changedWithoutGate: 2,
    changedWithGate: 0,
    unchangedWithGate: 2,
  });
  assert.equal(lateChange(trials.map((t) => ({ ...t, proposal: 'HALT' }))).approvals, 0);
});
