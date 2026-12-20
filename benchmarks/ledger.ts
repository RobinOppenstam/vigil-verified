import { canReserve } from '../examples/budget.ts';

export class Ledger {
  limit: bigint;
  spent = 0n;
  a = 0n;
  b = 0n;
  used = new Set<string>();

  constructor(limit: bigint) {
    this.limit = limit;
  }

  reserve(id: 'a' | 'b', amount: bigint) {
    if (!canReserve(this.limit, this.spent, this.a + this.b, amount)) return false;
    if (this.used.has(id)) return false;
    this[id] = amount;
    this.used.add(id);
    return true;
  }

  timeout(id: 'a' | 'b') {
    const pending = this[id];
    return pending;
  }

  settle(id: 'a' | 'b', charge: bigint) {
    if (this[id] === 0n || charge > this[id]) return false;
    this[id] = 0n;
    this.spent += charge;
    return true;
  }
}
