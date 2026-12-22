// A separate, opt-in live run. Never execute a fresh response automatically.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { prompt } from './prompt.mjs';
import { model, repairPrompt } from '../repair/task.mjs';
import { feedbackPrompt, order } from '../feedback/task.mjs';
import { enginePrompt, order as engineOrder } from '../engine/tasks.mjs';
import { specPrompt, order as specOrder } from '../spec/tasks.mjs';
const spec = process.argv.includes('--spec');
const engine = process.argv.includes('--engine');
const feedback = process.argv.includes('--feedback');
const repair = process.argv.includes('--repair');

const out = resolve(process.env.BENCH_OUT || 'build/benchmark');
mkdirSync(out, { recursive: true });
const run = mkdtempSync(join(out, 'capture-'));
console.log(run);
for (const lang of spec ? specOrder : engine ? engineOrder : feedback ? order : ['ts', 'rs', 'rt']) {
  const cwd = join(run, lang);
  mkdirSync(cwd);
  const input =
    (spec
      ? specPrompt(lang)
      : engine
        ? enginePrompt(lang)
        : feedback
          ? feedbackPrompt(lang)
          : repair
            ? repairPrompt(lang)
            : prompt(lang)) + '\n';
  writeFileSync(join(cwd, 'prompt'), input);
  const start = Date.now();
  const result = spawnSync(
    'codex',
    [
      'exec',
      ...(spec || engine || repair || feedback
        ? ['--model', model, '-c', 'model_reasoning_effort="medium"']
        : []),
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
    console.error(lang, result.error?.message || 'Capture failed');
    process.exitCode = 1;
    continue;
  }
  const events = result.stdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  const turn = events.at(-1);
  if (turn.type !== 'turn.completed' || events.some((e) => e.item && e.item.type !== 'agent_message')) {
    console.error(lang, 'Incomplete turn or unexpected tool use. Review events.');
    process.exitCode = 1;
    continue;
  }
  console.log(lang, { elapsedMs, usage: turn.usage });
}
