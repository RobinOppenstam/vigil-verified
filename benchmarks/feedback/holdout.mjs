const max = 2n ** 64n - 1n;
export const holdout = [
  [
    'reverse-spend',
    19n,
    [
      ['reserve', 'B', 16n, true, 0n, 0n, 16n],
      ['settle', 'B', 12n, true, 12n, 0n, 0n],
      ['reserve', 'A', 8n, false, 12n, 0n, 0n],
      ['reserve', 'A', 7n, true, 12n, 7n, 0n],
    ],
  ],
  [
    'closed-free',
    max,
    [
      ['reserve', 'B', max, true, 0n, 0n, max],
      ['settle', 'B', 0n, true, 0n, 0n, 0n],
      ['settle', 'B', 0n, false, 0n, 0n, 0n],
      ['reserve', 'B', max, false, 0n, 0n, 0n],
    ],
  ],
  [
    'double-timeout',
    31n,
    [
      ['reserve', 'A', 23n, true, 0n, 23n, 0n],
      ['settle', 'A', 21n, true, 21n, 0n, 0n],
      ['reserve', 'B', 10n, true, 21n, 0n, 10n],
      ['timeout', 'B', 0n, 10n, 21n, 0n, 10n],
      ['timeout', 'B', 0n, 10n, 21n, 0n, 10n],
      ['settle', 'B', 9n, true, 30n, 0n, 0n],
    ],
  ],
];
