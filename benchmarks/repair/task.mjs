import { prompt } from '../pilot/prompt.mjs';
import submissions from '../pilot/submissions.json' with { type: 'json' };

export const model = 'gpt-6.3-astra';
export function starter(lang) {
  const ts = lang === 'ts';
  const methods = submissions[ts ? 'ts' : 'rt'].methods;
  return {
    reserve: methods.reserve.replace(ts ? ' - this.spent' : ' - self.spent', ''),
    on_timeout:
      (ts
        ? 'if (second && this.spent > 0n) return 0n;\n'
        : 'if second && self.spent > 0 { return 0; }\n') + methods.on_timeout,
    settle: methods.settle.replace(
      ts ? 'this.b = 0n;' : 'self.b = 0;',
      ts
        ? '{ this.b = 0n; if (charge === 0n) this.used_b = false; }'
        : 'self.b = 0; if charge == 0 { self.used_b = false; }',
    ),
  };
}
export function repairPrompt(lang) {
  return (
    prompt(lang) +
    '\nRepair the following existing method bodies to satisfy the specification above. Return all three corrected bodies in the requested JSON format.\n' +
    JSON.stringify(starter(lang))
  );
}
