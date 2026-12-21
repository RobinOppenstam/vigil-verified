import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { starter } from '../repair/task.mjs';
import repaired from '../repair/submissions.json' with { type: 'json' };
import submissions from './submissions.json' with { type: 'json' };

function typescript(methods) {
  return `class Ledger {
    limit: bigint;
    spent = 0n;
    a = 0n;
    b = 0n;
    used_a = false;
    used_b = false;
    constructor(limit: bigint) { this.limit = limit; }
    reserve(id: string, amount: bigint) { const second = id === 'b'; ${methods.reserve} }
    timeout(id: string) { const second = id === 'b'; ${methods.on_timeout} }
    settle(id: string, charge: bigint) { const second = id === 'b'; ${methods.settle} }
  }\n`;
}

export function insertMethods(shared, methods) {
  for (const name of ['reserve', 'on_timeout', 'settle']) {
    const signature = shared.indexOf('    pub fn ' + name + '(');
    const start = shared.indexOf('\n    {\n', signature);
    const end = shared.indexOf('\n    }', start);
    assert(signature >= 0 && start > signature && end > start && methods[name]);
    shared = shared.slice(0, start) + '\n    {\n' + methods[name] + shared.slice(end);
  }
  return shared;
}

export function replayPilot({ out, pkg, shared, unannotated, execute, score, prove, repair }) {
  for (const phase of repair ? ['starter', 'repaired'] : ['pilot']) {
    for (const lang of pkg ? ['ts', 'rs', 'rt'] : ['ts']) {
      const dir = join(out, phase, lang);
      mkdirSync(dir, { recursive: true });
      const methods =
        phase === 'starter' ? starter(lang) : (repair ? repaired : submissions)[lang].methods;
      const code = lang === 'ts' ? typescript(methods) : insertMethods(shared, methods);
      const body = lang === 'ts' ? code : unannotated(code);
      const runtime = lang === 'rs' ? body.replace('#[derive(Drop)]', '') : body;
      const failures = score(execute(dir, lang, runtime));
      console.log(
        phase,
        lang,
        failures.map((f) => f.name),
      );
      assert.deepEqual(
        failures.map((f) => f.name),
        phase === 'starter' ? ['after-charge', 'free-receipt', 'late-timeout'] : [],
      );
      if (lang === 'rt') {
        const proof = prove(dir, code, pkg);
        console.log(proof);
        assert.equal(proof.verdict, phase === 'starter' ? 'rejected' : 'accepted');
        if (phase === 'starter') {
          assert.deepEqual(proof.goals.toSorted(), [
            'returns-clause-bound',
            'returns-clause-cost',
            'returns-clause-fixed',
            'returns-then-spent-gt0-clause-retry',
          ]);
        }
      }
    }
  }
}
