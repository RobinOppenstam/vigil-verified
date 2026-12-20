import { replay } from './budget.ts';

// All values in this fixture are whole cents.
function dollars(value: bigint) {
  return '$' + (value / 1_000_000n) + '.' + String(value % 1_000_000n / 10_000n).padStart(2, '0');
}

console.log('$5.00 cap   $4.70 spent   $0.20 held   $0.08 per attempt\n');
for (const release of [true, false]) {
  const result = replay(release);
  console.log(release ? 'Release on timeout' : 'Keep the hold');
  console.log('  Available at retry:', dollars(result.availableAtRetry));
  console.log('  Retry:', result.retry ? 'ALLOW' : 'DENY');
  console.log('  Committed:', dollars(result.committed),
    result.committed > result.limit ? '(over by ' + dollars(result.committed - result.limit) + ')' : '(within cap)');
}
