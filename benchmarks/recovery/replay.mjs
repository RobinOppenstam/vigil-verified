import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

export function replayRecovery({ out, pkg, prove }) {
  const dir = join(out, 'recovery');
  const negative = join(dir, 'negative');
  mkdirSync(negative, { recursive: true });
  const code = readFileSync(new URL('./settle.rt', import.meta.url), 'utf8');
  const proof = prove(dir, code, pkg);
  assert.equal(proof.verdict, 'accepted');
  const control = prove(negative, code.replace('if !confirmed { return false; }', ''), pkg);
  assert.ok(control.goals.includes('returns-clause-finality'));
  console.log({ proof, control });
  writeFileSync(join(dir, 'proof.json'), JSON.stringify({ proof, control }, null, 2) + '\n');
}
