// Deterministic browser model of the 40-proposal workload in benchmarks/agent/loop.ts.
export function simulate(scenario, interval) {
  const jobs = [];
  for (let n = 0; n < 625; n++) {
    let expected = 0,
      billed = 0,
      frozen = false,
      verified = false;
    for (let start = 0; start < 40 && !frozen; start += 4) {
      for (let slot = 0; slot < 4; slot++) {
        const id = n * 40 + start + slot;
        const cost = 3 + ((id * 17 + n * 3 + Math.floor(id / 7)) % 5);
        if (expected + cost > 100) continue;
        expected += cost;
        billed += cost;
        if (start && slot === 0) verified = true;
        if (scenario === 'ignoreKey' && id % 13 === 2) billed += cost;
        if (scenario === 'overcharge' && !start && !slot) billed++;
      }
      // Receipt alarms always take precedence over the reconciliation schedule.
      const alarm = scenario === 'overcharge' || scenario === 'conflict';
      frozen = interval > 0 && (alarm || ((start + 4) % interval === 0 && billed !== expected));
    }
    jobs.push({ billed, expected, frozen, verified });
  }
  return jobs;
}
