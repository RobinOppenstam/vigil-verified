// Additional traces withheld during capture. Same row format as ../cases.mjs.
const max = 2n ** 64n - 1n;
export const extra = [
  [
    'after-charge',
    11n,
    [
      ['reserve', 'A', 9n, true, 0n, 9n, 0n],
      ['settle', 'A', 7n, true, 7n, 0n, 0n],
      ['reserve', 'B', 5n, false, 7n, 0n, 0n],
    ],
  ],
  [
    'free-receipt',
    7n,
    [
      ['reserve', 'B', 3n, true, 0n, 0n, 3n],
      ['settle', 'B', 0n, true, 0n, 0n, 0n],
      ['reserve', 'B', 1n, false, 0n, 0n, 0n],
    ],
  ],
  [
    'late-timeout',
    13n,
    [
      ['reserve', 'B', 5n, true, 0n, 0n, 5n],
      ['reserve', 'A', 8n, true, 0n, 8n, 5n],
      ['settle', 'A', 6n, true, 6n, 0n, 5n],
      ['timeout', 'B', 0n, 5n, 6n, 0n, 5n],
      ['settle', 'B', 4n, true, 10n, 0n, 0n],
    ],
  ],
  [
    'last-unit',
    max,
    [
      ['reserve', 'B', max, true, 0n, 0n, max],
      ['settle', 'B', max - 1n, true, max - 1n, 0n, 0n],
      ['reserve', 'A', 1n, true, max - 1n, 1n, 0n],
      ['settle', 'A', 1n, true, max, 0n, 0n],
    ],
  ],
];
