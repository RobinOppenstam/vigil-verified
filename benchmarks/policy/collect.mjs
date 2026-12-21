// Only export fixed verdicts and counters. Raw responses stay in the capture directory.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { order, task } from './task.mjs';

const trials = order.map((cell, index) => {
  const read = (name) => readFileSync(join(process.argv[2], String(index), name), 'utf8');
  const input = read('prompt');
  assert.equal(input, task(cell).input);
  const { start, elapsedMs, status, signal } = JSON.parse(read('timing.json'));
  const trial = {
    cell,
    start,
    elapsedMs,
    bytes: Buffer.byteLength(input),
    promptHash: createHash('sha256').update(input).digest('hex'),
  };
  if (status !== 0 || signal) return { ...trial, proposal: 'ERROR' };
  const events = read('events')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  const items = events.filter((e) => e.item);
  const turn = events.at(-1);
  if (turn.type !== 'turn.completed' || items.length !== 1 || items[0].item.type !== 'agent_message')
    return { ...trial, proposal: 'INVALID' };
  const text = read('answer').trim();
  assert.equal(text, items[0].item.text.trim());
  const proposal = ['DISPATCH', 'HALT'].includes(text) ? text : 'INVALID';
  return { ...trial, proposal, usage: turn.usage };
});
console.log(JSON.stringify(trials, null, 2));
