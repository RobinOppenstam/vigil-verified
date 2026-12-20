// Exercise the Rust-compatible body before Rattle is bootstrapped.
// This never evaluates the AnTT contract and cannot establish a proof.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { canReserve } from '../examples/budget.ts';

const source = readFileSync(new URL('../implementations/rattle/src/lib.rt', import.meta.url), 'utf8');
const body = source.replace(/^#\[total\]$|^    ensures .*$/gm, '');
const main = `
fn main() {
    use std::io::{self, BufRead, Write};
    let mut out = io::BufWriter::new(io::stdout().lock());
    for row in io::stdin().lock().lines() {
        let v: Vec<u64> = row.unwrap().split_whitespace().map(|s| s.parse().unwrap()).collect();
        write!(out, "{}", can_reserve(v[0], v[1], v[2], v[3]) as u8).unwrap();
    }
}`;
const max = 2n ** 64n - 1n;
const values = [...Array.from({length: 12}, (_, i) => BigInt(i)), max / 2n, max - 1n, max];
const rows = [[5_000_000n, 4_700_000n, 200_000n, 80_000n], [5_000_000n, 4_700_000n, 280_000n, 80_000n]];
for (const l of values) for (const s of values) for (const h of values)
  for (const a of values) rows.push([l, s, h, a]);
const input = rows.map(r => r.join(' ')).join('\n');
const expected = rows.map(r => Number(canReserve(...r))).join('');
const dir = mkdtempSync(join(tmpdir(), 'vigil-test-'));
try {
  for (const [name, code] of [
    ['baseline', body],
    ['deny-exact-fit', body.replace('amount <= remaining', 'amount < remaining')],
    ['ignore-hold', body.replace('amount <= remaining - held', 'amount <= remaining')],
  ]) {
    const file = join(dir, name + '.rs');
    const exe = join(dir, name);
    writeFileSync(file, code + main);
    execFileSync(process.env.RUSTC || 'rustc', ['-C', 'overflow-checks=yes', file, '-o', exe]);
    const actual = execFileSync(exe, { input, encoding: 'utf8' });
    assert.equal(actual.length, rows.length);
    const differences = rows.filter((_, i) => expected[i] !== actual[i]);
    console.log(name, differences.length, 'differences across', rows.length, 'cases');
    if (name === 'baseline') assert.equal(differences.length, 0, String(differences[0]));
    else assert.ok(differences.length > 0, 'Mutation went undetected');
  }
} finally {
  rmSync(dir, { recursive: true });
}
