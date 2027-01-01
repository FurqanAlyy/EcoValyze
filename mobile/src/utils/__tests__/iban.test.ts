import { checkIban, formatIban, normalizeIban } from '../iban';

/** Test only. "TEST" is not a real bank code. */
const testIban = 'PK65TEST0000000000000000';

test('accepts a valid IBAN with spaces or small letters', () => {
  for (const value of [testIban, 'pk65 test 0000 0000 0000 0000', 'PK36 SCBL 0000 0011 2345 6702']) {
    expect(checkIban(value)).toBeUndefined();
  }
});

test.each([
  ['', 'Start with PK, then enter the rest of your IBAN.'],
  ['GB82WEST12345698765432', 'Start with PK, then enter the rest of your IBAN.'],
  [testIban.slice(0, -1), 'This IBAN is 1 character short. It should have 24.'],
  [testIban.slice(0, -4), 'This IBAN is 4 characters short. It should have 24.'],
  [`${testIban}0`, 'This IBAN is too long. It should have 24 characters.'],
  ['PK651EST0000000000000000', 'Check the letters and numbers against your bank app.'],
  ['PK66TEST0000000000000000', 'This IBAN is not valid. Check it against your bank app.'],
  // Two digits in the wrong order.
  ['PK36SCBL0000001123457602', 'This IBAN is not valid. Check it against your bank app.'],
])('%s is refused', (value, message) => {
  expect(checkIban(value)).toBe(message);
});

test('is shown in groups of four', () => {
  expect(formatIban('pk65test0')).toBe('PK65 TEST 0');
  expect(formatIban('PK65 TEST ')).toBe('PK65 TEST');
  expect(normalizeIban(formatIban(testIban))).toBe(testIban);
});
