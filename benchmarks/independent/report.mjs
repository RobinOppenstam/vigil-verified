import results from './results.json' with { type: 'json' };
import { summary } from './score.mjs';
console.table(summary(results));
console.table(
  Object.entries(results).map(([ticket, r]) => ({
    ticket,
    decisions: r.author.tested,
    mismatches: r.author.mismatches,
    independent: r.independent.verdict,
    critic: r.review.status,
    reference: r.reference.verdict,
  })),
);
