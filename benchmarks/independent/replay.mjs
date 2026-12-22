import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import original from '../spec/submissions.json' with { type: 'json' };
import { source } from '../spec/replay.mjs';
import { frozenClauses } from '../spec/oracle.mjs';
import { tasks, order } from '../spec/tasks.mjs';
import { inputs, expected } from './oracle.mjs';
import { challenge, audit, summary } from './score.mjs';

export function replayIndependent({ out, pkg, execute, prove }) {
  const root = join(out, 'independent');
  const responses = JSON.parse(readFileSync(new URL('./responses.json', import.meta.url)));
  const report = {};
  const cache = new Map();
  function check(dir, text) {
    if (cache.has(text)) return cache.get(text);
    mkdirSync(dir, { recursive: true });
    let result;
    try {
      result = prove(dir, text, pkg);
    } catch (error) {
      if (!error.message.startsWith('Inconclusive check')) throw error;
      const log = readFileSync(join(dir, 'proof.log'), 'utf8');
      if (!/^error: /m.test(log)) throw error;
      result = { verdict: 'inconclusive', diagnostic: log.match(/^error: .+$/m)[0] };
    }
    cache.set(text, result);
    return result;
  }
  for (const id of order) {
    const key = id.split('-')[1];
    const name = tasks[key][0].split('(')[0];
    const dir = join(root, id);
    const { author, verifier, critic } = responses[id];
    const proposal = challenge(key, critic);
    const grid = inputs(key);
    const all = proposal.input ? [...grid, proposal.input] : grid;
    const main =
      'fn main() {\n' +
      all.map((args) => 'println!("{}", ' + name + '(' + args.join(', ') + '));').join('\n') +
      '\n}\n';
    function run(role, body) {
      const path = join(dir, role);
      mkdirSync(path, { recursive: true });
      const lines = execute(path, 'rt', source(key, body), main).trim().split('\n');
      assert.equal(lines.length, all.length);
      for (const line of lines) assert.match(line, /^(true|false)$/);
      const bits = lines.map((v) => v === 'true');
      const mismatches = grid.filter((args, i) => expected(key, args) !== bits[i]).length;
      return {
        tested: grid.length,
        mismatches,
        decisions: bits.slice(0, grid.length).map(Number).join(''),
        example: bits[grid.length] ?? null,
      };
    }
    const old = original[id];
    const single = run('single', old.body);
    const candidate = run('author', author.body);
    const grade = (label, body, clauses) => check(join(dir, label), source(key, body, clauses));
    const result = (report[id] = {
      single,
      author: candidate,
      review: audit(key, critic, candidate.example),
      self: grade('self', old.body, old.ensures),
      cross: grade('cross', old.body, verifier.ensures),
      independent: grade('independent', author.body, verifier.ensures),
      reference: grade('reference', author.body, frozenClauses(name)),
      originalReference: grade('original-reference', old.body, frozenClauses(name)),
    });
    console.log(
      id,
      single.mismatches,
      candidate.mismatches,
      result.independent.verdict,
      result.review.status,
    );
    writeFileSync(join(root, 'results.json'), JSON.stringify(report, null, 2) + '\n');
  }
  console.table(summary(report));
}
