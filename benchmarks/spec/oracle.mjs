import { readFileSync } from 'node:fs';
const reference = readFileSync(new URL('../engine/rules.rt', import.meta.url), 'utf8');
const max = (1n << 64n) - 1n;
const values = [0n, 1n, 2n, 3n, 7n, 8n, max - 1n, max];
export function casesFor(key) {
  const cases = [];
  for (const a of values)
    for (const b of values) {
      if (key === 'sequence') cases.push([[a, b], b === a + 1n]);
      else
        for (const flag of [false, true]) {
          const ok = key === 'refund' ? b > 0n && b <= a : flag ? a === b : a <= b;
          cases.push([[a, b, flag], ok]);
        }
    }
  return cases;
}
export function frozenClauses(name) {
  const header = reference.split('pub fn ' + name + '(')[1].split('\n{')[0];
  return header
    .split('\n')
    .slice(1)
    .map((s) => s.trim());
}
