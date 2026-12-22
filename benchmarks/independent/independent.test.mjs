import test from 'node:test';
import assert from 'node:assert/strict';
import { order, prompt } from './tasks.mjs';
import { audit, challenge, summary } from './score.mjs';
import { expected, inputs } from './oracle.mjs';
import { casesFor } from '../spec/oracle.mjs';
import results from './results.json' with { type: 'json' };
import answers from './responses.json' with { type: 'json' };

test('author and verifier do not see the other response', () => {
  for (const id of order) {
    const pair = answers[id];
    for (const role of ['author', 'verifier']) assert.equal(prompt(id, role), prompt(id, role, pair));
    const critique = prompt(id, 'critic', pair);
    assert.ok(critique.includes(JSON.stringify(pair.author.body)));
    assert.ok(critique.includes(JSON.stringify(pair.verifier.ensures)));
  }
});

test('a mistaken reviewer can veto a correct decision and abstention does not veto', () => {
  const critic = { args: ['0', '2'], expected: true };
  assert.deepEqual(audit('sequence', critic, false), {
    status: 'false-alarm',
    actual: false,
    target: false,
    veto: true,
  });
  assert.equal(audit('sequence', { args: null }, false).veto, false);
  assert.equal(audit('sequence', critic, true).veto, false);
  assert.equal(challenge('sequence', { args: ['-1', '0'], expected: false }).status, 'invalid');
  assert.equal(
    challenge('sequence', { args: ['18446744073709551616', '0'], expected: false }).status,
    'invalid',
  );
});

test('expanded grid retains prior decisions and reproduces every mismatch and review', () => {
  assert.deepEqual(Object.keys(results), order);
  for (const id of order) {
    const key = id.split('-')[1],
      r = results[id];
    const grid = inputs(key);
    for (const [args, ok] of casesFor(key)) {
      assert.equal(expected(key, args), ok);
      assert.ok(grid.some((row) => row.every((v, i) => v === args[i])));
    }
    for (const run of [r.single, r.author]) {
      assert.equal(run.tested, grid.length);
      assert.equal(run.decisions.length, grid.length);
      assert.match(run.decisions, /^[01]+$/);
      assert.equal(
        run.mismatches,
        grid.filter((args, i) => expected(key, args) !== (run.decisions[i] === '1')).length,
      );
    }
    assert.deepEqual(r.review, audit(key, answers[id].critic, r.author.example));
  }
});

test('inconclusive checks count separately from successful blocks', () => {
  const sample = structuredClone(results);
  sample[order[0]].independent.verdict = 'inconclusive';
  const counts = summary(sample).find((r) => r.gate === 'independent');
  assert.equal(counts.inconclusive, 1);
  assert.equal(
    counts.wrongAllowed + counts.wrongBlocked + counts.correctAllowed + counts.correctBlocked,
    5,
  );
});

test('the recorded gates distinguish blocking a submission from identifying the defect', () => {
  assert.deepEqual(
    summary(results).map((r) => [r.gate, r.wrongAllowed, r.correctBlocked, r.inconclusive]),
    [
      ['single', 3, 0, 0],
      ['cross', 2, 0, 0],
      ['independent', 2, 0, 0],
      ['adversarial', 1, 0, 0],
      ['reference', 0, 0, 0],
    ],
  );
  assert.equal(results['brief-refund'].review.status, 'false-alarm');
  assert.equal(results['brief-period'].review.status, 'confirmed');
  assert.equal(results['brief-sequence'].review.status, 'abstained');
  for (const r of Object.values(results)) {
    assert.equal(r.single.decisions, r.author.decisions);
    assert.equal(r.reference.verdict, r.author.mismatches ? 'rejected' : 'accepted');
    assert.equal(r.originalReference.verdict, r.single.mismatches ? 'rejected' : 'accepted');
  }
});
