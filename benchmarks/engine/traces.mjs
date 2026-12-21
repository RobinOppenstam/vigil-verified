// Each row fixes the decision independently. Amounts use integer microdollars.
// Sign, period+ID, operation, receipt sequence, amount. A new period has a fresh cap.
export const traces = [
  [
    'interleaved',
    100n,
    `
+ 0A reserve 0 45
+ 0B reserve 0 30
+ 0C reserve 0 25
+ 0A capture 1 10
+ 0B capture 1 20
+ 0C timeout 0 0
+ 0A capture 2 15
- 0A capture 2 15
- 0A capture 4 5
+ 0A refund 3 6
- 0A refund 3 6
- 0A refund 4 20
+ 0A finalize 4 12
+ 0B finalize 2 0
- 0A capture 5 1
+ 0A refund 5 31
- 0A refund 6 1
- 0B reserve 0 1
+ 0C finalize 1 25`,
  ],
  [
    'rollover',
    60n,
    `
+ 0A reserve 0 35
+ 0B reserve 0 25
+ 0A capture 1 12
+ 0B timeout 0 0
- 1A reserve 0 60
roll
+ 1A reserve 0 60
- 0C reserve 0 1
+ 0B finalize 1 17
- 0B finalize 1 17
+ 1A capture 1 55
+ 0A finalize 2 13
+ 0A refund 3 25
- 1B reserve 0 1
+ 1A refund 2 10
+ 1B reserve 0 10
+ 1A finalize 3 4
+ 1B finalize 1 10`,
  ],
  [
    'boundary',
    2n ** 64n - 1n,
    `
- 0A refund 1 1
+ 0A reserve 0 18446744073709551614
- 0B reserve 0 2
+ 0B reserve 0 1
- 0B capture 18446744073709551615 1
+ 0A capture 1 18446744073709551614
+ 0B finalize 1 1
+ 0A finalize 2 0
+ 0A refund 3 18446744073709551614
+ 0C reserve 0 18446744073709551614
- 0C finalize 1 18446744073709551615
+ 0C finalize 1 0`,
  ],
  [
    'reconciliation',
    83n,
    `
+ 0C reserve 0 51
+ 0A reserve 0 32
+ 0C capture 1 11
+ 0C capture 2 9
- 0C refund 4 8
+ 0C refund 3 10
+ 0C finalize 4 1
- 0C refund 5 12
+ 0C refund 5 11
- 0C refund 5 11
+ 0B reserve 0 51
roll
+ 1C reserve 0 83
+ 0B capture 1 27
+ 0B refund 2 27
+ 0A finalize 1 32
- 1C capture 1 0
+ 1C finalize 1 83
+ 0B finalize 3 0
- 1C refund 2 0
+ 1C refund 2 83`,
  ],
];

export const followUp = [
  [
    'partial-after-close',
    12n,
    `
+ 0A reserve 0 12
+ 0A finalize 1 9
+ 0A refund 2 4
- 0A refund 2 4
+ 0A refund 3 5`,
  ],
];

export function scenario(cases = traces) {
  const rows = [];
  let main = 'fn main() {\n';
  for (const [name, cap, text] of cases) {
    let current = 0;
    const slots = {};
    main += '{\n';
    for (const p of [0, 1]) {
      main += `let mut b${p}=Book {cap:${cap},spent:0,held:0};\n`;
      for (const id of 'ABC') {
        const key = p + id;
        slots[key] = { held: 0n, paid: 0n, last: 0n, used: false, closed: false };
        main += `let mut s${key}=empty();\n`;
      }
    }
    for (const line of text.trim().split('\n')) {
      if (line === 'roll') {
        current++;
        continue;
      }
      const [sign, key, op, seq, value] = line.split(' ');
      const amount = BigInt(value);
      const p = key[0],
        s = slots[key];
      if (sign === '+') {
        if (op === 'reserve') {
          s.used = true;
          s.held = amount;
        }
        if (op === 'capture') {
          s.held -= amount;
          s.paid += amount;
        }
        if (op === 'finalize') {
          s.closed = true;
          s.held = 0n;
          s.paid += amount;
        }
        if (op === 'refund') s.paid -= amount;
        if (!['timeout', 'reserve'].includes(op)) s.last = BigInt(seq);
      }
      const totals = [0, 1].flatMap((period) =>
        ['paid', 'held'].map((field) =>
          [...'ABC'].reduce((sum, id) => sum + slots[period + id][field], 0n),
        ),
      );
      const expected = [sign === '+', ...totals, ...Object.values(s)].join(' ');
      rows.push({ name, line, expected });
      const code = ['reserve', 'capture', 'finalize', 'refund', 'timeout'].indexOf(op);
      main += `{ let ok=apply_event(&mut b${p},&mut s${key},${current},${p},${code},${seq},${amount});\n`;
      main += `println!("{} {} {} {} {} {} {} {} {} {}",ok,b0.spent,b0.held,b1.spent,b1.held,s${key}.held,s${key}.paid,s${key}.last,s${key}.used,s${key}.closed); }\n`;
    }
    main += '}\n';
  }
  return { main: main + '}\n', rows };
}
