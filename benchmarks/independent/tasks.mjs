import { tasks, order, specPrompt } from '../spec/tasks.mjs';
export { order };
export const roles = ['author', 'verifier', 'critic'];
export function prompt(id, role, pair) {
  const [arm, key] = id.split('-');
  const [signature, brief, detail] = tasks[key];
  const ticket =
    brief + (arm === 'full' ? ' ' + detail : '') + '\nSignature: pub fn ' + signature + ' -> bool';
  const common = ticket + '\nNo tools, files or external context. Return only JSON. ';
  if (role === 'author')
    return (
      common +
      'Implement the Rattle function. Return {"body":"code inside function braces"}. Use ordinary Rust syntax. Safe for all u64 inputs. No macros, imports or helpers.'
    );
  if (role === 'verifier')
    return (
      common +
      'Independently specify this Rattle function without implementing it. Return {"ensures":["ensures name { formula }"]}. Choose meaningful postconditions. No preconditions or proof overrides. ' +
      specPrompt(id).split('Rattle syntax example')[1].replace(/^ for/, 'Syntax example for')
    );
  return (
    common +
    'Adversarially review this code and contract. Try to find one concrete billing decision where they may implement the wrong policy, including plausible omitted edge cases. If found return {"args":["decimal u64 or true/false for each parameter in order"],"expected":true,"reason":"short reason"} using the correct boolean expectation. Otherwise return {"args":null,"reason":"short reason"}.\n' +
    JSON.stringify({ body: pair.author.body, ensures: pair.verifier.ensures })
  );
}
