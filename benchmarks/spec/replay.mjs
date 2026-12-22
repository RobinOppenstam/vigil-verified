import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { tasks, order } from './tasks.mjs';
import { casesFor, frozenClauses } from './oracle.mjs';

export function source(key, body, clauses = []) {
  const header = 'pub fn ' + tasks[key][0] + ' -> bool';
  const contract = clauses.map((line) => '    ' + line).join('\n');
  return (clauses.length ? '#[total]\n' : '') + header + '\n' + contract + '\n{\n' + body + '\n}\n';
}
export function replaySpec({ out, pkg, execute, prove }) {
  const answers = JSON.parse(readFileSync(new URL('./submissions.json', import.meta.url)));
  const results = {};
  const base = join(out, 'spec');
  for (const id of order) {
    const dir = join(base, id);
    const key = id.split('-')[1];
    const name = tasks[key][0].split('(')[0];
    const { body, ensures } = answers[id];
    const rows = casesFor(key);
    const driver =
      'fn main() {\n' +
      rows.map(([args]) => 'println!("{}", ' + name + '(' + args.join(', ') + '));').join('\n') +
      '\n}\n';
    mkdirSync(dir, { recursive: true });
    const lines = execute(dir, 'rt', source(key, body), driver).trim().split('\n');
    assert.equal(lines.length, rows.length);
    const failures = [];
    for (const [i, [args, expected]] of rows.entries()) {
      assert.match(lines[i], /^(true|false)$/);
      if (lines[i] !== String(expected))
        failures.push({ args: args.map(String), expected, actual: lines[i] === 'true' });
    }
    const result = (results[id] = {
      tested: rows.length,
      mismatches: failures.length,
      first: failures[0] ?? null,
    });
    result.decisions = lines.map((line) => (line === 'true' ? '1' : '0')).join('');
    for (const [label, clauses] of [
      ['self', ensures],
      ['reference', frozenClauses(name)],
    ]) {
      const check = join(dir, label);
      mkdirSync(check, { recursive: true });
      try {
        result[label] = prove(check, source(key, body, clauses), pkg);
      } catch (error) {
        const log = readFileSync(join(check, 'proof.log'), 'utf8');
        if (!error.message.startsWith('Inconclusive check') || !/^error: /m.test(log)) throw error;
        result[label] = { verdict: 'inconclusive', diagnostic: log.match(/^error: .+$/m)[0] };
      }
    }
    console.log(id, result.self.verdict, result.reference.verdict, result.mismatches);
    writeFileSync(join(base, 'results.json'), JSON.stringify(results, null, 2) + '\n');
  }
  assert.deepEqual(
    results,
    JSON.parse(readFileSync(new URL('./results.json', import.meta.url))),
    'Replayed evidence changed',
  );
}
