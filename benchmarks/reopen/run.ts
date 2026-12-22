import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { binaryGate } from '../agent/runtime.ts';

export function run(mode: 'robust' | 'rattle', count: number) {
  const dir = mkdtempSync(join(tmpdir(), 'vigil-reopen-'));
  try {
    const checkpoints = ['freeze', 'midway', 'committed'];
    let restartMs = 0;
    for (const phase of [...checkpoints, 'verify']) {
      const started = performance.now();
      const r = spawnSync(
        process.execPath,
        [
          '--disable-warning=ExperimentalWarning',
          fileURLToPath(new URL('worker.ts', import.meta.url)),
          dir,
          phase,
          mode,
          String(count),
        ],
        { encoding: 'utf8', timeout: 120000 },
      );
      if (phase === 'committed') restartMs = Number((performance.now() - started).toFixed(2));
      if (r.error) throw r.error;
      if (phase !== 'verify') {
        assert.equal(r.signal, 'SIGKILL', r.stderr);
        continue;
      }
      assert.equal(r.status, 0, r.stderr);
      return {
        node: process.version,
        mode,
        jobsPerCase: count,
        checkpoints,
        restartMs,
        ...JSON.parse(r.stdout),
      };
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
if (import.meta.main) {
  const rule = binaryGate('reopen');
  try {
    for (let flags = 0; flags < 16; flags++) {
      for (const [a, b] of [
        [0, 0],
        [99, 100],
        [100, 99],
        [100, 100],
        [101, 101],
        [255, 255],
      ]) {
        assert.equal(await rule.decide(flags, a, b), flags === 15 && a === b && a <= 100);
      }
    }
  } finally {
    rule.close();
  }
  console.log(JSON.stringify(run('rattle', 100), null, 2));
}
