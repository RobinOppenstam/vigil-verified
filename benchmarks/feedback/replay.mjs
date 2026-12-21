import { summary } from './summary.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { insertMethods } from '../pilot/replay.mjs';
import { starter } from '../repair/task.mjs';
import { pairs, order } from './task.mjs';
import { holdout } from './holdout.mjs';

export function replayFeedback({ out, pkg, shared, unannotated, execute, score, prove }) {
  const base = join(out, 'feedback');
  const grades = {};
  function grade(id, methods) {
    const dir = join(base, id);
    mkdirSync(dir, { recursive: true });
    const code = insertMethods(shared, methods);
    const failures = score(execute(dir, 'rt', unannotated(code)));
    const proof = prove(dir, code, pkg);
    const passed = failures.length === 0 && proof.verdict === 'accepted';
    grades[id] = { failures, proof, passed };
    console.log(
      id,
      failures.map((f) => f.name),
      proof.verdict,
    );
    return grades[id];
  }
  const control = grade('starter', starter('rt'));
  assert.deepEqual(
    control.failures.map((f) => f.name),
    [...pairs.map((p) => p[0]), ...holdout.map((h) => h[0])],
  );
  const log = readFileSync(join(base, 'starter', 'proof.log'), 'utf8');
  for (const [name, method, goal, clause, actual] of pairs) {
    assert.equal(control.failures.find((f) => f.name === name).actual, actual);
    assert.ok(control.proof.goals.includes(goal));
    const diagnostic = log.split('error: `impl-Ledger-' + method + '`')[1]?.split('error:')[0];
    assert.ok(diagnostic?.includes('⟦' + clause + '⟧'));
  }
  const trials = JSON.parse(readFileSync(new URL('./submissions.json', import.meta.url), 'utf8'));
  for (const id of order) grade(id, trials[id].methods);
  console.table(summary(trials, grades));
  writeFileSync(join(base, 'grades.json'), JSON.stringify(grades, null, 2) + '\n');
  assert.ok(
    order.every((id) => grades[id].passed),
    'A submission failed. See grades.json',
  );
}
