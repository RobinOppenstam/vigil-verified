import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { driver, modes, schedules, trials } from './driver.mjs';
const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');

export function checkSimulation(output) {
  const lines = output.trim().split('\n');
  const rows = [],
    simulation = [];
  for (const price of [8, 5]) {
    for (const [index, mode] of modes.entries()) {
      const totals = {};
      let overspent = 0,
        total = 0;
      for (const [i, schedule] of schedules.entries()) {
        const overlap = schedule[0] !== schedule[1];
        const held = price === 5 ? 10 : mode === 'naive' && overlap ? 16 : 8;
        assert.equal(lines.shift(), `case ${index} ${price} ${i} ${held}`);
        const count = Math.floor(trials / 6) + Number(i < trials % 6);
        totals[schedule] = held;
        total += count * held;
        if (held > 10) overspent += count;
      }
      assert.equal(lines.shift(), `sum ${index} ${price} ${overspent} ${total}`);
      simulation.push({ mode, price, trials, overspent, totals });
    }
    for (const held of [0, price]) {
      const line = lines.shift();
      const ok = held + price <= 10;
      assert.equal(line, `row ${price} ${held} ${ok} ${ok ? held + price : held}`);
      const [, p, h, accepted, next] = line.split(' ');
      rows.push({ price: +p, held: +h, ok: accepted === 'true', next: +next });
    }
  }
  assert.equal(lines.length, 0);
  return { simulation, rows };
}

export function replayRace({ out, pkg, prove, budget, execute, unannotated }) {
  const dir = join(out, 'race');
  const negative = join(dir, 'negative');
  mkdirSync(negative, { recursive: true });
  const source = budget + '\n' + read('./commit.rt');
  const proof = prove(dir, source, pkg);
  assert.equal(proof.verdict, 'accepted');
  const defect = source.replace('if observed != book.held { return false; }', '');
  const control = prove(negative, defect, pkg);
  assert.ok(control.goals.includes('returns-clause-bound'));
  const output = execute(dir, 'rt', unannotated(source), driver());
  const { simulation, rows } = checkSimulation(output);
  const sqlite = runSQLite(rows, dir);
  writeFileSync(
    join(dir, 'results.json'),
    JSON.stringify({ proof, control, simulation, rows, sqlite }, null, 2) + '\n',
  );
  console.table(simulation.map(({ totals, ...row }) => row));
  console.table(sqlite.results);
}

export function runSQLite(rows, dir) {
  return JSON.parse(
    execFileSync('python3', [fileURLToPath(new URL('./sqlite_race.py', import.meta.url)), dir], {
      input: JSON.stringify(rows),
      encoding: 'utf8',
      timeout: 90000,
    }),
  );
}
