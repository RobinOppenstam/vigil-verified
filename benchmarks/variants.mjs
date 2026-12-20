// TypeScript and shared Rust/Rattle edits. Leave the proof clauses fixed.
export const variants = [
  ['baseline'],
  ['exact-fit', ['amount <= limit', 'amount < limit'], ['amount <= remaining', 'amount < remaining']],
  [
    'ignore-hold',
    ['amount <= limit - spent - held', 'amount <= limit - spent'],
    ['amount <= remaining - held', 'amount <= remaining'],
  ],
  [
    'wrap-total',
    ['amount <= limit - spent - held', 'BigInt.asUintN(64, spent + held + amount) <= limit'],
    ['amount <= remaining - held', 'spent.wrapping_add(held).wrapping_add(amount) <= limit'],
  ],
  [
    'release-on-timeout',
    ['return pending;', 'this[id] = 0n; return pending;'],
    [
      'let pending = state.on_timeout(second);',
      'let pending = state.on_timeout(second); if second { state.b = 0; } else { state.a = 0; }',
    ],
  ],
  [
    'duplicate-receipt',
    [
      'this[id] === 0n || charge > this[id]',
      'id === "a" ? (this.a !== 0n && charge > this.a) : (this.b === 0n || charge > this.b)',
    ],
    ['self.a == 0 || charge > self.a', 'self.a != 0 && charge > self.a'],
  ],
  [
    'reuse-id',
    ['this.used.has(id)', 'id === "b" && this.used.has(id)'],
    ['if self.used_a { return false; }', 'if false { return false; }'],
  ],
];
