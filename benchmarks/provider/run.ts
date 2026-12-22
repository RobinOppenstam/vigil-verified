import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { calls, limit, runtime } from '../agent/runtime.ts';
import { counters, job } from '../agent/loop.ts';

export const scenarios = ['control', 'ignoreKey', 'overcharge', 'conflict'] as const;
export type Scenario = (typeof scenarios)[number];
type Mode = 'robust' | 'rattle';

export function provider(
  db: ReturnType<typeof runtime>,
  scenario: Scenario,
  deliver: (n: number, id: number, reserved: number, reported: number) => void,
  onDuplicate: (added: number) => void,
) {
  return {
    ...db,
    charge(n: number, id: number, cost: number) {
      // A second internal billing row for the same client-supplied key.
      if (scenario === 'ignoreKey' && db.alreadyBilled(id)) {
        const added = db.charge(n, -1 - id, cost);
        onDuplicate(added);
        return added;
      }
      const extra = scenario === 'overcharge' && id === n * calls ? 1 : 0;
      return db.charge(n, id, cost + extra);
    },
    receipt(n: number, id: number, cost: number) {
      const first = id === n * calls;
      deliver(n, id, cost, cost + (scenario === 'overcharge' && first ? 1 : 0));
      if (scenario === 'conflict' && first) deliver(n, id, cost, cost + 1);
    },
  };
}

export async function trial(mode: Mode, scenario: Scenario, jobs: number) {
  const dir = mkdtempSync(join(tmpdir(), 'vigil-provider-'));
  const db = runtime(dir, mode);
  const stats = counters();
  let duplicates = 0,
    mismatchedReceipts = 0,
    conflictingReceipts = 0;
  let ledgerOver = 0,
    unbalanced = 0,
    maxLedger = 0;
  let firstBreach: { job: number; ledger: number; bill: number } | null = null;
  const receipts = new Map<number, number>();

  // Passive monitor. Observations never feed back into admission.
  function deliver(n: number, id: number, reserved: number, reported: number) {
    if (reported !== reserved) mismatchedReceipts++;
    const prior = receipts.get(id);
    if (prior !== undefined && prior !== reported) conflictingReceipts++;
    receipts.set(id, reported);
    db.receipt(n, id, reported);
  }

  const store = provider(db, scenario, deliver, (added) => {
    duplicates += added;
  });

  try {
    for (let n = 0; n < jobs; n++) {
      receipts.clear();
      await job(store, n, stats, []);
      const { spent, held } = db.ledger(n);
      const { billed } = db.bill(n);
      maxLedger = Math.max(maxLedger, spent + held);
      if (spent + held > limit) ledgerOver++;
      if (billed !== spent) unbalanced++;
      if (billed > limit && !firstBreach) firstBreach = { job: n, ledger: spent, bill: billed };
    }
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }

  return {
    scenario,
    proposals: stats.approved + stats.denied,
    approved: stats.approved,
    retries: stats.retries,
    charges: stats.charges,
    duplicates,
    mismatchedReceipts,
    conflictingReceipts,
    ledgerOver,
    maxLedger,
    openCents: stats.unresolved,
    unbalanced,
    providerOver: stats.overBudgetJobs,
    maxBill: stats.maxBill,
    excessCents: stats.excessCents,
    ledgerCents: stats.recorded,
    billedCents: stats.billed,
    firstBreach,
  };
}

if (import.meta.main) {
  const jobs = 625;
  const results = [];
  for (const scenario of scenarios) {
    const ts = await trial('robust', scenario, jobs);
    const rt = await trial('rattle', scenario, jobs);
    assert.deepEqual(rt, ts);
    assert.equal(ts.proposals, calls * jobs);
    assert.equal(ts.ledgerOver + ts.openCents, 0);
    assert.equal(ts.duplicates, scenario === 'ignoreKey' ? ts.retries : 0);
    assert.equal(ts.conflictingReceipts, scenario === 'conflict' ? jobs : 0);
    if (scenario === 'control' || scenario === 'conflict')
      assert.equal(ts.providerOver + ts.unbalanced, 0);
    else assert(ts.providerOver > 0);
    results.push({ robust: ts, rattle: rt });
  }
  console.log(
    JSON.stringify(
      { node: process.version, jobsPerScenario: jobs, limitCents: limit, results },
      null,
      2,
    ),
  );
}
