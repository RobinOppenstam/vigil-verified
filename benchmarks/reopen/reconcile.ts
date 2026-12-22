import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { binaryGate, limit } from '../agent/runtime.ts';

export function recovery(dir: string, mode: 'robust' | 'rattle') {
  // One local provider snapshot, locked against changes until the ledger commit.
  const db = new DatabaseSync(join(dir, 'ledger.db'));
  db.prepare('ATTACH DATABASE ? AS provider').run(join(dir, 'provider.db'));
  db.exec(`CREATE TABLE IF NOT EXISTS provider.reports(job INTEGER PRIMARY KEY,epoch INTEGER,final INTEGER);
    CREATE TRIGGER IF NOT EXISTS provider.invalidate AFTER INSERT ON bills
    BEGIN DELETE FROM reports WHERE job=NEW.job; END;`);
  const rule = mode === 'rattle' ? binaryGate('reopen') : undefined;
  const status = db.prepare(`SELECT f.active,f.epoch,r.epoch AS reported,r.final FROM freezes f
    LEFT JOIN provider.reports r ON f.job=r.job WHERE f.job=?`);
  const rows = (table: string) =>
    db.prepare('SELECT id,cost FROM ' + table + ' WHERE job=? ORDER BY id');
  const requests = rows('requests'),
    bills = rows('provider.bills');
  const report = db.prepare('INSERT OR REPLACE INTO provider.reports VALUES (?,?,?)');
  const settle = db.prepare('UPDATE requests SET settled=1 WHERE job=? AND settled=0');
  const release = db.prepare('UPDATE freezes SET active=0 WHERE job=? AND active=1 AND epoch=?');
  return {
    publish(job: number, epoch: number, final: boolean) {
      report.run(job, epoch, Number(final));
    },
    async poll(job: number, afterSettlement?: () => void) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const state = status.get(job);
        if (!state?.active) {
          db.exec('COMMIT');
          return false;
        }
        const local = requests.all(job),
          remote = bills.all(job);
        const matched =
          local.length === remote.length &&
          local.every((r, i) => r.id === remote[i].id && r.cost === remote[i].cost);
        const expected = local.reduce((s, r) => s + Number(r.cost), 0);
        const billed = remote.reduce((s, r) => s + Number(r.cost), 0);
        const flags =
          1 |
          (state.reported === state.epoch ? 2 : 0) |
          (state.final === 1 ? 4 : 0) |
          (matched ? 8 : 0);
        const ok = rule
          ? await rule.decide(flags, Math.min(billed, 255), Math.min(expected, 255))
          : flags === 15 && billed === expected && billed <= limit;
        if (ok) {
          settle.run(job);
          afterSettlement?.();
          if (release.run(job, state.epoch).changes !== 1) throw Error('Freeze changed');
        }
        db.exec('COMMIT');
        return ok;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    close() {
      rule?.close();
      db.close();
    },
  };
}
