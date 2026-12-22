import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { order, roles, prompt } from './tasks.mjs';
import { model } from '../repair/task.mjs';
const out = resolve(process.env.BENCH_OUT || 'build/benchmark');
mkdirSync(out, { recursive: true });
const run = mkdtempSync(join(out, 'independent-'));
console.log(run);
const data = { model, effort: 'medium' };
for (const id of order) {
  const pair = (data[id] = {});
  for (const role of roles) {
    const cwd = join(run, id, role);
    mkdirSync(cwd, { recursive: true });
    const input = prompt(id, role, pair) + '\n';
    writeFileSync(join(cwd, 'prompt'), input);
    const start = Date.now();
    const result = spawnSync(
      'codex',
      [
        'exec',
        '--model',
        model,
        '-c',
        'model_reasoning_effort="medium"',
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
    const events = (result.stdout || '')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    const items = events.filter((e) => e.item);
    if (
      result.status !== 0 ||
      events.at(-1)?.type !== 'turn.completed' ||
      items.length !== 1 ||
      items[0].item.type !== 'agent_message'
    )
      throw Error('Capture failed at ' + cwd);
    const answer = JSON.parse(items[0].item.text);
    pair[role] = { ...answer, elapsedMs, usage: events.at(-1).usage };
    writeFileSync(join(run, 'responses.json'), JSON.stringify(data, null, 2) + '\n');
    console.log(id, role, elapsedMs);
  }
}
