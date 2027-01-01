import { formatAmount, formatPkr } from '../formatPkr';

test.each([
  [0, 'PKR 0'],
  [980, 'PKR 980'],
  [1250, 'PKR 1,250'],
  [1234567, 'PKR 1,234,567'],
  [-200, 'PKR -200'],
])('formats %d as %s', (amount, expected) => {
  expect(formatPkr(amount)).toBe(expected);
});

test('amounts without the currency use a minus sign', () => {
  expect([1900, -220, 0].map(formatAmount)).toEqual(['1,900', '−220', '0']);
});
