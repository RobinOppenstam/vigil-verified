import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { repairPrompt, model } from './task.mjs';

import { feedbackPrompt, order } from '../feedback/task.mjs';
import { enginePrompt, order as engineOrder } from '../engine/tasks.mjs';
import { specPrompt, order as specOrder } from '../spec/tasks.mjs';
const spec = process.argv.includes('--spec');
const engine = process.argv.includes('--engine');
const feedback = process.argv.includes('--feedback');
const report = { model, effort: 'medium' };
for (const lang of spec ? specOrder : engine ? engineOrder : feedback ? order : ['ts', 'rs', 'rt']) {
  const read = (name) => readFileSync(join(process.argv[2], lang, name), 'utf8');
  assert.equal(
    read('prompt'),
    (spec
      ? specPrompt(lang)
      : engine
        ? enginePrompt(lang)
        : feedback
          ? feedbackPrompt(lang)
          : repairPrompt(lang)) + '\n',
  );
  const { elapsedMs, status, signal } = JSON.parse(read('timing.json'));
  assert.equal(status, 0);
  assert.equal(signal, null);
  const events = read('events')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  assert.deepEqual(
    events.map((e) => e.type),
    ['thread.started', 'turn.started', 'item.completed', 'turn.completed'],
  );
  assert.equal(events[2].item.type, 'agent_message');
  assert.equal(events[2].item.text.trim(), read('answer').trim());
  const methods = JSON.parse(read('answer'));
  if (spec) {
    assert.deepEqual(Object.keys(methods).sort(), ['body', 'ensures']);
    assert.ok(
      typeof methods.body === 'string' && Array.isArray(methods.ensures) && methods.ensures.length,
    );
    report[lang] = { elapsedMs, usage: events[3].usage, ...methods };
    continue;
  }
  assert.deepEqual(
    Object.keys(methods).sort(),
    engine ? ['after', 'before'] : ['on_timeout', 'reserve', 'settle'],
  );
  for (const body of Object.values(methods)) assert.equal(typeof body, 'string');
  report[lang] = { elapsedMs, usage: events[3].usage, methods };
}
console.log(JSON.stringify(report, null, 2));
