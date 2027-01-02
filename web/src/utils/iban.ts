/** In groups of four, such as "PK00 TEST 0000". The same as in mobile/src/utils/iban.ts. */
export function formatIban(value: string): string {
  return value.replace(/[^0-9A-Za-z]/g, '').toUpperCase().replace(/(.{4})(?=.)/g, '$1 ');
}
