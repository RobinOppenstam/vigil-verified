import { repairPrompt } from '../repair/task.mjs';
import { extra } from '../repair/cases.mjs';

// One real diagnostic per arm, drawn from the same faulty ledger.
export const pairs = [
  [
    'after-charge',
    'reserve',
    'returns-clause-bound',
    'self.new.spent + self.new.a + self.new.b ≤ self.new.limit',
    'true 7 0 5',
  ],
  [
    'free-receipt',
    'settle',
    'returns-clause-fixed',
    '(self.new.limit ≡ self.old.limit) × (self.new.used_a ≡ self.old.used_a) × (self.new.used_b ≡ self.old.used_b)',
    'true 0 0 1',
  ],
  [
    'late-timeout',
    'on_timeout',
    'returns-then-spent-gt0-clause-retry',
    'second ≡ true → result ≡ self.now.b',
    '0 6 0 5',
  ],
];
export const order = ['test-0', 'proof-0', 'proof-1', 'test-1', 'test-2', 'proof-2'];
export function diagnostic(id) {
  const [arm, index] = id.split('-');
  const [name, method, goal, clause, actual] = pairs[index];
  if (arm === 'proof') return `Rattle failed to prove ${method} goal ${goal}: ⟦${clause}⟧`;
  const [, cap, events] = extra.find(([n]) => n === name);
  const trace = events.slice(0, index === '2' ? 4 : 3);
  return `Failed test. Cap ${cap}. Events: ${trace.map((e) => e.slice(0, 3).join(' ')).join(', ')}. Final output (return, spent, A, B) expected ${trace.at(-1).slice(3).join(' ')}, got ${actual}. Timeout ignores its numeric input.`;
}
export function feedbackPrompt(id) {
  return (
    repairPrompt('rt') +
    '\nOnly one diagnostic is shown. Fix all defects, including any others you find.\n' +
    diagnostic(id)
  );
}
