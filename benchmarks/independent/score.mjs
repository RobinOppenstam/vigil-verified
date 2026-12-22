import { expected } from './oracle.mjs';

export function challenge(key, critic) {
  if (critic.args === null) return { status: 'abstained' };
  const args = critic.args;
  if (
    !Array.isArray(args) ||
    args.length !== (key === 'sequence' ? 2 : 3) ||
    typeof critic.expected !== 'boolean' ||
    !args
      .slice(0, 2)
      .every((v) => typeof v === 'string' && /^\d{1,20}$/.test(v) && BigInt(v) < 2n ** 64n) ||
    (args.length === 3 && !['true', 'false'].includes(args[2]))
  )
    return { status: 'invalid' };
  const input = [BigInt(args[0]), BigInt(args[1])];
  if (args.length === 3) input.push(args[2] === 'true');
  return { status: 'proposed', input };
}

export function audit(key, critic, actual) {
  const parsed = challenge(key, critic);
  if (parsed.status !== 'proposed') return { status: parsed.status, veto: false };
  if (typeof actual !== 'boolean') throw Error('Missing observed result');
  const veto = actual !== critic.expected;
  const target = expected(key, parsed.input);
  return {
    status: veto ? (target === critic.expected ? 'confirmed' : 'false-alarm') : 'agrees',
    veto,
    actual,
    target,
  };
}

export function summary(results) {
  const gates = {
    single: (r) => [r.single, r.self],
    cross: (r) => [r.single, r.cross],
    independent: (r) => [r.author, r.independent],
    adversarial: (r) => [r.author, r.independent, r.review.veto],
    reference: (r) => [r.author, r.reference],
  };
  return Object.entries(gates).map(([gate, select]) => {
    const counts = {
      gate,
      wrongAllowed: 0,
      wrongBlocked: 0,
      correctAllowed: 0,
      correctBlocked: 0,
      inconclusive: 0,
    };
    for (const r of Object.values(results)) {
      const [run, proof, veto] = select(r);
      if (!['accepted', 'rejected'].includes(proof.verdict)) {
        counts.inconclusive++;
        continue;
      }
      const label =
        (run.mismatches ? 'wrong' : 'correct') +
        (proof.verdict === 'accepted' && !veto ? 'Allowed' : 'Blocked');
      counts[label]++;
    }
    return counts;
  });
}
