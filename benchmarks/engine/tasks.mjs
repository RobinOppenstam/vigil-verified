import { readFileSync } from 'node:fs';
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
export const rules = read('./rules.rt');
export const engine = read('./engine.rt');
export const faults = {
  sequence: ['seq - 1 == last', 'seq > last'],
  refund: ['amount <= paid', '!closed && amount <= paid'],
  period: ['!opening || origin == current', 'origin == current'],
};
export function broken(key) {
  const [before, after] = faults[key];
  return rules.replace('    ' + before + '\n', '    ' + after + '\n');
}

export const order = [
  'test-sequence',
  'proof-sequence',
  'proof-refund',
  'test-refund',
  'test-period',
  'proof-period',
];
export const hints = {
  sequence: [
    'follows(last=2, seq=4) returned true, expected false.',
    'ordered',
    'result ≡ true → last + 1 ≡ seq',
  ],
  refund: [
    'refundable(paid=31, amount=31, closed=true) returned false, expected true.',
    'available',
    '0 < amount → amount ≤ paid → result ≡ true',
  ],
  period: [
    'allowed(origin=0, current=1, opening=false) returned false, expected true.',
    'late',
    'opening ≡ false → origin ≤ current → result ≡ true',
  ],
};
export function enginePrompt(id) {
  const [arm, key] = id.split('-');
  const [test, goal, clause] = hints[key];
  const source = broken(key)
    .split('\n')
    .filter((line) => !/^\/\/|^#|^    ensures/.test(line))
    .join('\n');
  return `Repair this Rattle spending engine. No tools or external context. Return JSON only: {"before":"exact old expression","after":"new expression"}. Change exactly one final boolean expression line in one of the three predicate functions, without indentation, braces, comments or semicolons. Keep all other lines fixed. Use ordinary Rust operators. Avoid overflow on any u64 inputs. Numbers in the proof language are mathematical naturals.
A book tracks one period, with concurrent holds processed serially. Bookkeeping uses per-request receipt numbers starting at 1. A final payment closes further charges. Retries and late messages are possible. New reservations belong to the active period. Preserve valid behavior for all inputs.
${source}
${engine}
${arm === 'test' ? 'Failing example: ' + test : 'Failed proof obligation ' + goal + ': ' + clause}`;
}

// Only replay reviewed submissions. This edit budget is not an execution sandbox.
export function patch(key, { before, after }) {
  const source = broken(key);
  const editable = source
    .split('\n')
    .filter((line, i, lines) => line.startsWith('    ') && lines[i + 1] === '}');
  const target = '    ' + before;
  if (
    !editable.includes(target) ||
    before === after ||
    typeof after !== 'string' ||
    !after.trim() ||
    /[\r\n{};]|\/\/|\/\*/.test(after)
  )
    throw Error('Invalid one-line edit');
  return source.replace('\n' + target + '\n}', () => '\n    ' + after + '\n}');
}
