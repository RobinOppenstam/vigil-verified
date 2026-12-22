const max = 2n ** 64n - 1n;
const grid = [0n, 1n, 2n, 3n, 4n, 7n, 8n, 9n, 15n, 16n, 100n, 101n, max - 2n, max - 1n, max];
export function expected(key, [a, b, flag]) {
  if (key === 'sequence') return b === a + 1n;
  if (key === 'period') return flag ? a === b : a <= b;
  if (key === 'refund') return b > 0n && b <= a;
  throw Error('Unknown task');
}
export function inputs(key) {
  return grid.flatMap((a) =>
    grid.flatMap((b) =>
      key === 'sequence'
        ? [[a, b]]
        : [
            [a, b, false],
            [a, b, true],
          ],
    ),
  );
}
