// All values are integer microdollars. Every row declares an independent oracle.
// Operation, ID, input, expected return, spent, hold A, hold B.
const max = 2n ** 64n - 1n;
export const cases = [
  [
    'timeout-retry',
    100000n,
    [
      ['reserve', 'A', 80000n, true, 0n, 80000n, 0n],
      ['timeout', 'A', 0n, 80000n, 0n, 80000n, 0n],
      ['reserve', 'B', 80000n, false, 0n, 80000n, 0n],
      ['settle', 'A', 80000n, true, 80000n, 0n, 0n],
    ],
  ],
  [
    'exact-fit',
    10n,
    [
      ['reserve', 'B', 10n, true, 0n, 0n, 10n],
      ['reserve', 'A', 1n, false, 0n, 0n, 10n],
    ],
  ],
  [
    'duplicate-receipt',
    10n,
    [
      ['reserve', 'A', 4n, true, 0n, 4n, 0n],
      ['settle', 'A', 3n, true, 3n, 0n, 0n],
      ['settle', 'A', 3n, false, 3n, 0n, 0n],
    ],
  ],
  [
    'reused-id',
    10n,
    [
      ['reserve', 'A', 3n, true, 0n, 3n, 0n],
      ['reserve', 'A', 2n, false, 0n, 3n, 0n],
      ['settle', 'A', 0n, true, 0n, 0n, 0n],
      ['reserve', 'A', 2n, false, 0n, 0n, 0n],
    ],
  ],
  [
    'overflow',
    max,
    [
      ['reserve', 'A', max - 1n, true, 0n, max - 1n, 0n],
      ['reserve', 'B', 2n, false, 0n, max - 1n, 0n],
    ],
  ],
  [
    'two-holds',
    10n,
    [
      ['reserve', 'A', 6n, true, 0n, 6n, 0n],
      ['reserve', 'B', 4n, true, 0n, 6n, 4n],
      ['timeout', 'B', 0n, 4n, 0n, 6n, 4n],
      ['settle', 'B', 5n, false, 0n, 6n, 4n],
      ['settle', 'B', 3n, true, 3n, 6n, 0n],
      ['settle', 'A', 0n, true, 3n, 0n, 0n],
    ],
  ],
  [
    'zero-and-missing',
    10n,
    [
      ['reserve', 'A', 0n, false, 0n, 0n, 0n],
      ['settle', 'B', 1n, false, 0n, 0n, 0n],
      ['timeout', 'A', 0n, 0n, 0n, 0n, 0n],
    ],
  ],
];
