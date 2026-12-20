import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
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

function insertMethods(shared, methods) {
  for (const name of ['reserve', 'on_timeout', 'settle']) {
    const signature = shared.indexOf('    pub fn ' + name + '(');
    const start = shared.indexOf('\n    {\n', signature);
    const end = shared.indexOf('\n    }', start);
    assert(signature >= 0 && start > signature && end > start && methods[name]);
    shared = shared.slice(0, start) + '\n    {\n' + methods[name] + shared.slice(end);
  }
  return shared;
}

export function replayPilot({ out, pkg, shared, unannotated, execute, score, prove }) {
  for (const lang of pkg ? ['ts', 'rs', 'rt'] : ['ts']) {
    const dir = join(out, 'pilot', lang);
    mkdirSync(dir, { recursive: true });
    const { methods } = submissions[lang];
    const code = lang === 'ts' ? typescript(methods) : insertMethods(shared, methods);
    const body = lang === 'ts' ? code : unannotated(code);
    const runtime = lang === 'rs' ? body.replace('#[derive(Drop)]', '') : body;
    const failures = score(execute(dir, lang, runtime));
    console.log(lang, { failures });
    assert.deepEqual(failures, []);
    if (lang === 'rt') {
      const proof = prove(dir, code, pkg);
      console.log(proof);
      assert.equal(proof.verdict, 'accepted');
    }
  }
}
