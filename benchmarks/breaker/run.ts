import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { binaryGate, calls, limit, runtime, width } from '../agent/runtime.ts';
import { counters, job } from '../agent/loop.ts';
import { provider, scenarios, type Scenario } from '../provider/run.ts';

export async function trial(
  mode: 'robust' | 'rattle',
  scenario: Scenario,
  interval: 1 | 5,
  jobs: number,
) {
  const dir = mkdtempSync(join(tmpdir(), 'vigil-breaker-'));
  const db = runtime(dir, mode);
  const rule = mode === 'rattle' ? binaryGate('breaker') : undefined;
  const stats = counters();
  let frozen = false,
    invalid = false,
    duplicates = 0,
    rejected = 0,
    freezes = 0;
  let stoppedRetries = 0,
    blocked = 0,
    maxAtFreeze = 0,
    billedAtFreeze = 0,
    extraAtFreeze = 0;
  const waves: Record<number, number> = {};
  const receipts = new Map<number, number>();
  const store = {
    ...provider(
      db,
      scenario,
      (n, id, _, reported) => {
        const previous = receipts.get(id);
        if (db.reservation(id) !== reported || (previous !== undefined && previous !== reported)) {
          invalid = true;
          rejected++;
          return;
        }
        receipts.set(id, reported);
        db.receipt(n, id, reported);
      },
      (added) => {
        duplicates += added;
      },
    ),
    async admit(n: number, id: number, cost: number) {
      if (!frozen) return db.admit(n, id, cost);
      if (db.reservation(id) !== undefined) stoppedRetries++;
      else blocked++;
      return false;
    },
  };

  try {
    for (let n = 0; n < jobs; n++) {
      frozen = false;
      invalid = false;
      receipts.clear();
      let snapshot = 0;
      await job(store, n, stats, [], false, async (wave, beforeRetry) => {
        // Receipt alarms preempt retries. Only reconcile totals after a closed wave.
        if (frozen || (!invalid && (beforeRetry || wave % interval !== 0))) return;
        const { spent, held } = db.ledger(n);
        const { billed } = db.bill(n);
        const expected = spent + held;
        const reference = invalid || billed !== expected;
        if (rule) {
          frozen = await rule.decide(invalid ? 2 : 0, billed, expected);
          assert.equal(frozen, reference);
        } else frozen = reference;
        if (!frozen) return;
        db.freeze(n);
        freezes++;
        waves[wave] = (waves[wave] ?? 0) + 1;
        snapshot = billed;
        billedAtFreeze += billed;
        extraAtFreeze += Math.max(0, billed - expected);
        maxAtFreeze = Math.max(maxAtFreeze, billed);
      });
      if (frozen) assert.equal(db.bill(n).billed, snapshot, 'new billing after freeze');
    }
  } finally {
    rule?.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
  return {
    scenario,
    intervalWaves: interval,
    proposals: stats.approved + stats.denied,
    approved: stats.approved,
    verifiedJobs: stats.verifiedJobs,
    freezes,
    waves,
    blockedProposals: blocked,
    stoppedRetries,
    rejectedReceipts: rejected,
    duplicates,
    openCents: stats.unresolved,
    billedAtFreeze,
    extraAtFreeze,
    maxAtFreeze,
    billedCents: stats.billed,
    providerOver: stats.overBudgetJobs,
    excessCents: stats.excessCents,
    maxBill: stats.maxBill,
  };
}

if (import.meta.main) {
  // Probe both state bits and both directions of a mismatch in the compiled bridge.
  const probe = binaryGate('breaker');
  try {
    for (const flags of [0, 1, 2, 3]) {
      for (const [bill, expected] of [[0, 0], [100, 100], [0, 255], [255, 0]]) {
        assert.equal(await probe.decide(flags, bill, expected), flags !== 0 || bill !== expected);
      }
    }
  } finally {
    probe.close();
  }
  const baseline = JSON.parse(
    readFileSync(new URL('../provider/results.json', import.meta.url), 'utf8'),
  );
  const jobs = baseline.jobsPerScenario;
  assert.equal(baseline.limitCents, limit);
  const results = [];
  for (const scenario of scenarios) {
    const old = baseline.results.find(
      (x: { rattle: { scenario: string } }) => x.rattle.scenario === scenario,
    ).rattle;
    for (const interval of [1, 5] as const) {
      const r = await trial('rattle', scenario, interval, jobs);
      assert.equal(r.proposals, jobs * calls);
      assert.equal(r.freezes, scenario === 'control' ? 0 : jobs);
      if (scenario === 'control') {
        assert.equal(r.billedCents, old.billedCents);
        assert.equal(r.approved, old.approved);
      }
      results.push({
        ...r,
        baselineOver: old.providerOver,
        foregoneApprovals: old.approved - r.approved,
      });
    }
  }
  console.log(
    JSON.stringify(
      { node: process.version, jobsPerScenario: jobs, limitCents: limit, width, results },
      null,
      2,
    ),
  );
}
