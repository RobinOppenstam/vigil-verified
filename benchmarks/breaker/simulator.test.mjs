import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate } from '../../docs/simulate.js';
import provider from '../provider/results.json' with { type: 'json' };
import breaker from './results.json' with { type: 'json' };

for (const row of [...provider.results.map((r) => r.rattle), ...breaker.results]) {
  const interval = (row.intervalWaves || 0) * breaker.width;
  test('dashboard replay ' + row.scenario + ' / ' + interval, () => {
    const jobs = simulate(row.scenario, interval);
    assert.equal(jobs.length, breaker.jobsPerScenario);
    assert.equal(jobs.filter((j) => j.billed > 100).length, row.providerOver);
    assert.equal(
      jobs.reduce((s, j) => s + j.billed, 0),
      row.billedCents,
    );
    assert.equal(Math.max(...jobs.map((j) => j.billed)), row.maxBill);
    assert.equal(jobs.filter((j) => j.frozen).length, row.freezes ?? 0);
    assert.equal(jobs.filter((j) => j.verified).length, row.verifiedJobs ?? 625);
    assert.equal(
      jobs.reduce((s, j) => s + j.billed - j.expected, 0),
      row.extraAtFreeze ?? row.billedCents - row.ledgerCents,
    );
  });
}
