// A separate, opt-in live run. Never execute a fresh response automatically.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { order, task } from './task.mjs';

const out = resolve(process.env.BENCH_OUT || 'build/benchmark');
mkdirSync(out, { recursive: true });
const run = mkdtempSync(join(out, 'capture-'));
console.log(run);
for (const [index, cell] of order.entries()) {
  const cwd = join(run, String(index));
  mkdirSync(cwd);
  const input = task(cell).input;
  writeFileSync(join(cwd, 'prompt'), input);
  const start = Date.now();
  const result = spawnSync(
    'codex',
    [
      'exec',
      '--ignore-user-config',
      '--ephemeral',
      '--skip-git-repo-check',
      '--sandbox',
      'read-only',
      '-C',
      cwd,
      '--json',
      '-o',
      join(cwd, 'answer'),
      '-',
    ],
    { cwd, input, encoding: 'utf8', timeout: 150000 },
  );
  const elapsedMs = Date.now() - start;
  writeFileSync(join(cwd, 'events'), result.stdout || '');
  writeFileSync(join(cwd, 'stderr'), result.stderr || '');
  writeFileSync(
    join(cwd, 'timing.json'),
    JSON.stringify({ start, elapsedMs, status: result.status, signal: result.signal }),
  );
  if (result.error || result.status !== 0) {
    console.error(cell, result.error?.message || 'Capture failed');
    process.exitCode = 1;
    continue;
  }
  const events = result.stdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  const turn = events.at(-1);
  if (turn.type !== 'turn.completed' || events.some((e) => e.item && e.item.type !== 'agent_message')) {
    console.error(cell, 'Incomplete turn or unexpected tool use. Review events.');
    process.exitCode = 1;
    continue;
  }
  console.log(cell, { elapsedMs, usage: turn.usage });
}
