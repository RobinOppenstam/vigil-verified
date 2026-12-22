import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir, arch, platform } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { calls, width, limit, modes, type Mode } from './runtime.ts';
import { counters } from './loop.ts';

export function run(mode: Mode, jobs: number) {
  const dir = mkdtempSync(join(tmpdir(), 'vigil-agent-'));
  const total = counters();
  const ms: number[] = [];
  let elapsed = 0,
    crashes = 0;
  try {
    for (let first = 0; first < jobs; first += 500) {
      const count = Math.min(500, jobs - first);
      for (const action of ['crash', 'resume']) {
        const result = spawnSync(
          process.execPath,
          [
            '--disable-warning=ExperimentalWarning',
            fileURLToPath(new URL('worker.ts', import.meta.url)),
            dir,
            mode,
            String(first),
            String(count),
            action,
          ],
          { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024, timeout: 120000 },
        );
        if (result.error) throw result.error;
        if (action === 'crash') {
          assert.equal(result.signal, 'SIGKILL', result.stderr);
          crashes++;
          continue;
        }
        assert.equal(result.status, 0, result.stderr);
        const chunk = JSON.parse(result.stdout);
        elapsed += chunk.elapsed;
        ms.push(...chunk.ms);
        for (const k of Object.keys(total) as (keyof typeof total)[]) {
          if (k === 'maxBill') total[k] = Math.max(total[k], chunk.stats[k]);
          else total[k] += chunk.stats[k];
        }
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.equal(ms.length, jobs * calls);
  assert.equal(total.approved + total.denied, ms.length);
  ms.sort((a, b) => a - b);
  const percentile = (p: number) => Number(ms[Math.ceil(ms.length * p) - 1].toFixed(4));
  return {
    mode,
    ...total,
    crashes,
    elapsedMs: Math.round(elapsed),
    opsPerSecond: Math.round((ms.length * 1000) / elapsed),
    p50ms: percentile(0.5),
    p95ms: percentile(0.95),
    p99ms: percentile(0.99),
  };
}

if (import.meta.main) {
  const jobs = Number(process.env.JOBS ?? 2500);
  assert(Number.isSafeInteger(jobs) && jobs > 0);
  const results = modes.map((m) => run(m, jobs));
  const behavior = ({
    mode,
    elapsedMs,
    opsPerSecond,
    p50ms,
    p95ms,
    p99ms,
    ...stats
  }: ReturnType<typeof run>) => stats;
  assert.deepEqual(behavior(results[1]), behavior(results[2]));
  for (const r of results.slice(1)) {
    assert.equal(
      r.overBudgetJobs +
        r.falseDenials +
        r.falseRetryDenials +
        r.unresolved +
        r.allowedAfterExhaustion,
      0,
    );
    assert.equal(r.billed, r.recorded);
    assert.equal(r.approved, r.charges);
  }
  console.log(
    JSON.stringify(
      {
        node: process.version,
        sqlite: process.versions.sqlite,
        platform: platform(),
        arch: arch(),
        jobs,
        calls,
        width,
        limit,
        results,
      },
      null,
      2,
    ),
  );
}
