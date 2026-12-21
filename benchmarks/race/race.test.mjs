import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { schedules } from './driver.mjs';
import { checkSimulation } from './replay.mjs';
import results from './results.json' with { type: 'json' };

const output = readFileSync(new URL('./observations.txt', import.meta.url), 'utf8');

test('six distinct orders cover every placement of two A steps among four', () => {
  assert.equal(new Set(schedules).size, 6);
  for (const schedule of schedules) assert.equal([...schedule].sort().join(''), 'AABB');
});

test('saved native output matches every schedule and aggregate', () => {
  const { simulation, rows } = checkSimulation(output);
  assert.deepEqual(simulation, results.simulation);
  assert.deepEqual(rows, results.rows);
  assert.deepEqual(
    simulation.map((r) => r.overspent),
    [66667, 0, 0, 0, 0, 0],
  );
  assert.throws(() => checkSimulation(output.replace('case 2 5 1 10', 'case 2 5 1 5')));
  assert.throws(() => checkSimulation(output.replace('row 8 8 false 8', 'row 8 8 true 16')));
});

test('checked commit rejects removal of freshness check and SQLite admits both exact fits', () => {
  assert.equal(results.proof.verdict, 'accepted');
  assert.ok(results.control.goals.includes('returns-clause-bound'));
  assert.equal(results.sqlite.results.length, 6);
  for (const row of results.sqlite.results) {
    const unsafe = row.mode === 'naive' && row.cents === 8;
    assert.equal(row.overspent, unsafe ? results.sqlite.rounds : 0);
    assert.equal(row.both_approved, unsafe || row.cents === 5 ? results.sqlite.rounds : 0);
  }
});
