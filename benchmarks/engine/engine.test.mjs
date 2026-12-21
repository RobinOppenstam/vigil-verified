import test from 'node:test';
import assert from 'node:assert/strict';
import { scenario, followUp } from './traces.mjs';
import { order, enginePrompt, patch, rules } from './tasks.mjs';
import answers from './submissions.json' with { type: 'json' };
import scores from './scores.json' with { type: 'json' };

test('repair pairs share one implementation and can only replace a predicate line', () => {
  for (const id of order) {
    const key = id.split('-')[1];
    const context = (arm) =>
      enginePrompt(arm + '-' + key)
        .split('\n')
        .slice(0, -1);
    assert.deepEqual(context('test'), context('proof'));
    assert.equal(patch(key, answers[id].methods), rules);
    assert.deepEqual(scores[id].failures, []);
    assert.equal(scores[id].proof.verdict, 'accepted');
  }
  for (const after of ['true;', 'true\nfalse', '{ true }', 'true // override', 'seq > last']) {
    assert.throws(() => patch('sequence', { before: 'seq > last', after }));
  }
  assert.throws(() => patch('sequence', { before: 'if seq == 0 { return false; }', after: 'true' }));
});

test('the old book reconciles without touching the new hold', () => {
  const { rows } = scenario();
  assert.equal(rows.length, 68);
  const late = rows.find((r) => r.name === 'rollover' && r.line === '+ 0B finalize 1 17');
  assert.equal(late.expected, 'true 29 23 0 60 0 17 1 true true');
  assert.equal(scenario(followUp).rows[2].expected, 'true 5 0 0 0 0 5 2 true true');
});

test('all seeded faults fail both a trace and a proof obligation', () => {
  for (const key of ['sequence', 'refund', 'period']) {
    assert.ok(scores[key].failures.length);
    assert.equal(scores[key].proof.verdict, 'rejected');
  }
});
