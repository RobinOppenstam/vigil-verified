import { rules, broken, faults, engine, hints, patch, order } from './tasks.mjs';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { scenario, followUp } from './traces.mjs';
export function replayEngine({ out, pkg, prove, budget, execute, unannotated }) {
  const { main, rows } = scenario();
  const results = {};
  function grade(key, source) {
    const dir = join(out, key);
    mkdirSync(dir, { recursive: true });
    const code = budget + '\n' + source;
    const timing = {};
    const start = performance.now();
    const output = execute(dir, 'rt', unannotated(code) + '\n' + engine, main, timing)
      .trim()
      .split('\n');
    const runtimeMs = Math.round(performance.now() - start);
    assert.equal(output.length, rows.length);
    const failures = [];
    for (const [index, row] of rows.entries()) {
      if (output[index] !== row.expected && !failures.some((f) => f.name === row.name))
        failures.push({ ...row, actual: output[index] });
    }
    const before = performance.now();
    const proof = prove(dir, code, pkg);
    const proofMs = Math.round(performance.now() - before);
    results[key] = { failures, proof, ...timing, runtimeMs, proofMs };
    console.log(key, rows.length, failures.length, proof.verdict);
    writeFileSync(join(out, 'scores.json'), JSON.stringify(results, null, 2) + '\n');
  }
  grade('baseline', rules);
  assert.deepEqual(results.baseline.failures, []);
  assert.equal(results.baseline.proof.verdict, 'accepted');
  for (const key of Object.keys(faults)) {
    grade(key, broken(key));
    assert.ok(results[key].failures.length);
    const [, goal, clause] = hints[key];
    assert.deepEqual(results[key].proof.goals, ['returns-clause-' + goal]);
    assert.ok(readFileSync(join(out, key, 'proof.log'), 'utf8').includes('⟦' + clause + '⟧'));
  }
  const trials = JSON.parse(readFileSync(new URL('./submissions.json', import.meta.url), 'utf8'));
  for (const id of order) grade(id, patch(id.split('-')[1], trials[id].methods));
  for (const id of order) {
    assert.deepEqual(results[id].failures, [], id);
    assert.equal(results[id].proof.verdict, 'accepted', id);
  }
  // Post-hoc coverage control kept out of the original trial scores.
  const restricted = patch('refund', {
    before: faults.refund[1],
    after: 'amount <= paid && (!closed || amount == paid)',
  });
  grade('full-only', restricted);
  assert.deepEqual(results['full-only'].failures, []);
  assert.deepEqual(results['full-only'].proof.goals, ['returns-clause-available']);
  const regression = scenario(followUp);
  for (const [key, source] of [
    ['baseline', rules],
    ['full-only', restricted],
  ]) {
    const dir = join(out, key, 'regression');
    mkdirSync(dir, { recursive: true });
    const code = unannotated(budget + '\n' + source) + '\n' + engine;
    const lines = execute(dir, 'rt', code, regression.main).trim().split('\n');
    assert.equal(lines.length, regression.rows.length);
    const first = regression.rows.findIndex((row, i) => lines[i] !== row.expected);
    assert.equal(first, key === 'baseline' ? -1 : 2);
    console.log(
      key,
      'partial refund regression',
      first === -1 ? 'passed' : 'first mismatch at event ' + (first + 1),
    );
  }
  console.table(
    order.map((id) => ({
      id,
      agentMs: trials[id].elapsedMs,
      compileMs: results[id].compileMs,
      proofMs: results[id].proofMs,
      passed: !results[id].failures.length && results[id].proof.verdict === 'accepted',
    })),
  );
}
