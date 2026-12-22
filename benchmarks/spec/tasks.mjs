export const order = [
  'brief-sequence',
  'full-refund',
  'brief-period',
  'full-sequence',
  'brief-refund',
  'full-period',
];
export const tasks = {
  sequence: [
    'follows(last: u64, seq: u64)',
    'Decide whether to apply an incoming receipt with sequence number seq. The most recently applied number is last. Prevent replays and older receipts.',
    'Numbers start at 1 with last initially 0. Accept exactly the next consecutive number. Reject gaps. No number follows the maximum u64.',
  ],
  refund: [
    'refundable(paid: u64, amount: u64, closed: bool)',
    'Decide whether to permit a refund of amount against a payment with remaining paid balance paid. The closed flag indicates final settlement. Prevent excessive refunds.',
    'Accept exactly positive amounts up to and including the remaining paid balance, even after settlement.',
  ],
  period: [
    'allowed(origin: u64, current: u64, opening: bool)',
    'Decide whether to process an event for billing period origin while current is active. opening means a new reservation, otherwise the event is a receipt. Keep billing periods isolated.',
    'Only current-period reservations are allowed. Accept all receipts from the current or any earlier period. Reject future events.',
  ],
};
export function specPrompt(id) {
  const [arm, key] = id.split('-');
  const [signature, brief, detail] = tasks[key];
  return `Write a Rattle function and its formal postconditions for this billing ticket.
${brief}${arm === 'full' ? ' ' + detail : ''}
Signature: pub fn ${signature} -> bool
No tools, files or external context. Return only JSON {"ensures":["ensures name { formula }"],"body":"code inside function braces"}. Choose your own meaningful guarantees. No preconditions, helpers, imports, macros, or proof overrides. Use ordinary Rust syntax for the body, safe on all u64 inputs.
Rattle syntax example for an unrelated maximum function returning u64: ensures lower { x ≤ result } and ensures pick { x < y → result ≡ y }. Each clause must have a distinct lowercase name. In formulas use result, true, false, ≡ for equality, ≤, <, × for conjunction of parenthesized facts, → for implication. Arithmetic in formulas is over natural numbers. Keep each clause on one line. The harness provides #[total] and automatic proof search.`;
}
