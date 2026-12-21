import assert from 'node:assert/strict';
import test from 'node:test';
import { diagnostic, feedbackPrompt, order, pairs } from './task.mjs';
import { summary } from './summary.mjs';
import { holdout } from './holdout.mjs';
import trials from './submissions.json' with { type: 'json' };
import grades from './grades.json' with { type: 'json' };
import previous from '../repair/submissions.json' with { type: 'json' };

test('paired prompts differ only in a diagnostic observed on the starter', () => {
  assert.equal(new Set(order).size, 6);
  for (const [i, [name, , goal]] of pairs.entries()) {
    const trace = grades.starter.failures.find((f) => f.name === name);
    const prefixes = ['test', 'proof'].map((arm) => {
      const id = arm + '-' + i;
      assert.ok(order.includes(id));
      const hint = diagnostic(id);
      if (arm === 'test')
        assert.ok(hint.includes('expected ' + trace.expected + ', got ' + trace.actual));
      else assert.ok(grades.starter.proof.goals.includes(goal) && hint.includes(goal));
      return feedbackPrompt(id).slice(0, -hint.length);
    });
    assert.equal(prefixes[0], prefixes[1]);
  }
  for (const [name] of holdout) assert.ok(grades.starter.failures.some((f) => f.name === name));
});
test('saved grades and repairs reproduce the reported tie', () => {
  for (const id of order) {
    assert.deepEqual(trials[id].methods, previous.rt.methods);
    assert.deepEqual(grades[id], { failures: [], proof: { verdict: 'accepted' }, passed: true });
  }
  assert.deepEqual(
    summary(trials, grades).map((row) => row.passed),
    [3, 3],
  );
  const changed = { ...grades, 'proof-0': { passed: false } };
  assert.deepEqual(
    summary(trials, changed).map((row) => row.passed),
    [3, 2],
  );
});
