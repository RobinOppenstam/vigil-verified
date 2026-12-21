import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import fixture from './fixture.json' with { type: 'json' };

const script = fileURLToPath(new URL('./resolve_policy.py', import.meta.url));
const resolved = JSON.parse(
  execFileSync(process.env.SEMA_PYTHON || 'python3', [script], { encoding: 'utf8' }),
);
assert.deepEqual(resolved, fixture);
console.log('Sema Core reproduced both references, the vocabulary root and strict handshake verdicts.');
