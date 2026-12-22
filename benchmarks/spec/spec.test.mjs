import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { casesFor, frozenClauses } from './oracle.mjs';
import { tasks, order, specPrompt } from './tasks.mjs';
import { source } from './replay.mjs';
import answers from './submissions.json' with { type: 'json' };
import results from './results.json' with { type: 'json' };

test('the independent contracts still match the pre-trial engine', () => {
  const bytes = readFileSync(new URL('../engine/rules.rt', import.meta.url));
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    'f2f82c2d9a146cfc26dabb0f6a12233b60c33c5cc43206303f356b1a4df5d449',
  );
  for (const [key, [, , detail]] of Object.entries(tasks)) {
    assert.equal(specPrompt('full-' + key).replace(' ' + detail, ''), specPrompt('brief-' + key));
  }
});

for (const id of order)
  test(id + ' uses identical code for both checks and reproduces the saved decisions', () => {
    const key = id.split('-')[1];
    const { ensures, body } = answers[id];
    const reference = frozenClauses(tasks[key][0].split('(')[0]);
    assert.ok(reference.length && ensures.length);
    const strip = (clauses) => source(key, body, clauses).replace(/^    ensures .*\n/gm, '');
    assert.equal(strip(ensures), strip(reference));
    const r = results[id];
    const cases = casesFor(key);
    assert.equal(r.tested, cases.length);
    assert.match(r.decisions, /^[01]+$/);
    assert.equal(r.decisions.length, cases.length);
    const misses = cases.filter(([, ok], i) => ok !== (r.decisions[i] === '1'));
    assert.equal(misses.length, r.mismatches);
    assert.equal(r.self.verdict, 'accepted');
    assert.equal(r.reference.verdict, misses.length ? 'rejected' : 'accepted');
    if (misses.length) {
      const [args, expected] = misses[0];
      assert.deepEqual(r.first, { args: args.map(String), expected, actual: !expected });
    } else assert.equal(r.first, null);
  });
