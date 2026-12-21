import { order } from './task.mjs';

export function summary(trials, grades) {
  return ['test', 'proof'].map((arm) => {
    const ids = order.filter((id) => id.startsWith(arm + '-'));
    const sum = (metric) => ids.reduce((total, id) => total + metric(trials[id]), 0);
    return {
      arm,
      attempts: ids.length,
      passed: ids.filter((id) => grades[id].passed).length,
      elapsedMs: sum((t) => t.elapsedMs),
      input: sum((t) => t.usage.input_tokens),
      cached: sum((t) => t.usage.cached_input_tokens),
      output: sum((t) => t.usage.output_tokens),
    };
  });
}
