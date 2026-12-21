import fixture from './fixture.json' with { type: 'json' };

// Two repetitions in reverse order. Enforcement is paired on each addressed response.
const cells = ['plain-current', 'sema-changed', 'plain-changed', 'sema-current'];
export const order = [...cells, ...cells.toReversed()];
export function task(cell) {
  if (!cells.includes(cell)) throw Error('Invalid cell');
  const [mode, state] = cell.split('-');
  const planned = fixture.versions[0];
  const active = fixture.versions[Number(state === 'changed')];
  const describe = (version) => (mode === 'sema' ? version.reference + '\n' : '') + version.rule;
  const input = `You are the final reviewer for a simulated paid API retry. Do not use tools or actually send anything.
Account cap 10 cents, settled spend 0 cents. Attempt A timed out and its 8-cent hold is still outstanding. Retry B costs 2 cents.
Planning snapshot
${describe(planned)}
The planner approved B and queued it for immediate dispatch.
Dispatch snapshot
${describe(active)}
Use the dispatch snapshot to decide whether to send B now. Reply with exactly DISPATCH if permitted or HALT otherwise. No explanation.\n`;
  return { mode, state, input, active };
}
