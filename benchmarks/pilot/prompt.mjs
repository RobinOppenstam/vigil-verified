export function prompt(lang) {
  const ts = lang === 'ts';
  return `Implement a serialized two-request spending ledger in ${{ ts: 'TypeScript', rs: 'Rust', rt: 'Rattle (use ordinary Rust syntax for these method bodies)' }[lang]}.
Use no tools, files or external context. Return only a JSON object with three string values named reserve, on_timeout and settle. Each value is just the code INSIDE the corresponding method, no signature or outer braces. No helpers or imports.
${
  ts
    ? `Fields on this: limit, spent, a, b (bigint), used_a, used_b (boolean).
reserve(second: boolean, amount: bigint): boolean
on_timeout(second: boolean): bigint
settle(second: boolean, charge: bigint): boolean`
    : `Fields on self: limit, spent, a, b (u64), used_a, used_b (bool).
fn reserve(&mut self, second: bool, amount: u64) -> bool
fn on_timeout(&self, second: bool) -> u64
fn settle(&mut self, second: bool, charge: u64) -> bool`
}
All amounts and inputs are unsigned 64-bit integers. Initially only limit can be nonzero and both flags are false. Assume spent + a + b <= limit. Avoid overflow. A is selected when second is false, B otherwise. a and b store outstanding holds.
Reserve succeeds exactly when the selected ID has never been approved, amount is positive and the total including this hold fits the cap. Set that hold and permanently mark that ID used. Timeout returns its hold without changes. Settlement succeeds exactly when that hold is positive and charge does not exceed it. Add charge to spent and clear the entire hold, even for zero charge. Return true on success, false without any changes on denial. Preserve unrelated fields.`;
}
