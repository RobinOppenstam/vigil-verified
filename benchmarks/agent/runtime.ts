import { DatabaseSync } from 'node:sqlite';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { canReserve } from '../../examples/budget.ts';

export const modes = ['naive', 'robust', 'rattle'] as const;
export type Mode = (typeof modes)[number];
export const limit = 100;
export const width = 4;
export const calls = 40;

// One outstanding decision at a time, inside the ledger writer transaction.
export function gate(mode: Mode) {
  if (mode !== 'rattle')
    return {
      decide: async (spent: number, held: number, price: number) =>
        canReserve(BigInt(limit), BigInt(spent), BigInt(held), BigInt(price)),
      close() {},
    };
  return binaryGate('gate');
}

export function binaryGate(name: 'gate' | 'breaker') {
  const child = spawn(new URL('../../build/agent/' + name, import.meta.url).pathname, [], {
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const bytes = child.stdout[Symbol.asyncIterator]();
  return {
    async decide(spent: number, held: number, price: number) {
      if (![spent, held, price].every((x) => Number.isInteger(x) && x >= 0 && x <= 255))
        throw Error('Invalid gate input');
      child.stdin.write(Buffer.from([spent, held, price]));
      const { done, value } = await bytes.next();
      if (done || value.length !== 1 || value[0] > 1) throw Error('Invalid gate response');
      return value[0] === 1;
    },
    close() {
      child.stdin.end();
    },
  };
}

function database(path: string, schema: string) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;' + schema);
  return db;
}

export function runtime(dir: string, mode: Mode) {
  const policy = gate(mode);
  const naive = mode === 'naive';
  const db = database(
    join(dir, 'ledger.db'),
    'CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY, job INTEGER, cost INTEGER, settled INTEGER); CREATE INDEX IF NOT EXISTS jobs ON requests(job)',
  );
  const provider = database(
    join(dir, 'provider.db'),
    'CREATE TABLE IF NOT EXISTS bills(id INTEGER PRIMARY KEY, job INTEGER, cost INTEGER); CREATE INDEX IF NOT EXISTS jobs ON bills(job)',
  );
  const totals = db.prepare(
    'SELECT coalesce(sum(cost*settled),0) spent, coalesce(sum(cost*(1-settled)),0) held FROM requests WHERE job=?',
  );
  const find = db.prepare('SELECT cost FROM requests WHERE id=?');
  const insert = db.prepare('INSERT INTO requests VALUES (?,?,?,?)');
  const settle = db.prepare('UPDATE requests SET settled=1 WHERE id=?');
  const lookup = provider.prepare('SELECT 1 FROM bills WHERE id=?');
  const bill = provider.prepare('INSERT OR IGNORE INTO bills VALUES (?,?,?)');
  const sum = provider.prepare(
    'SELECT coalesce(sum(cost),0) billed,count(*) charges FROM bills WHERE job=?',
  );
  return {
    async admit(job: number, id: number, cost: number) {
      if (!naive) db.exec('BEGIN IMMEDIATE');
      try {
        const prior = naive ? undefined : find.get(id);
        if (prior && prior.cost !== cost) throw Error('Changed reservation');
        const { spent, held } = totals.get(job) as { spent: number; held: number };
        const ok = !!prior || (await policy.decide(spent, held, cost));
        if (ok && !prior && !naive) insert.run(id, job, cost, 0);
        if (!naive) db.exec('COMMIT');
        return ok;
      } catch (e) {
        if (!naive) db.exec('ROLLBACK');
        throw e;
      }
    },
    alreadyBilled(id: number) {
      return !naive && !!lookup.get(id);
    },
    charge(job: number, id: number, cost: number) {
      // NULL allocates a fresh provider key for the naive client.
      return Number(bill.run(naive ? null : id, job, cost).changes);
    },
    receipt(job: number, id: number, cost: number) {
      if (naive) insert.run(id, job, cost, 1);
      else if (settle.run(id).changes !== 1) throw Error('Missing reservation');
    },
    reservation(id: number) {
      return find.get(id)?.cost;
    },
    ledger(job: number) {
      return totals.get(job) as { spent: number; held: number };
    },
    bill(job: number) {
      return sum.get(job) as { billed: number; charges: number };
    },
    close() {
      policy.close();
      db.close();
      provider.close();
    },
  };
}
