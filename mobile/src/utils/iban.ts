const ibanLength = 24;

/** Capital letters and digits only. */
export function normalizeIban(value: string): string {
  return value.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
}

/** In groups of four, such as "PK65 TEST 0000". */
export function formatIban(value: string): string {
  return normalizeIban(value).replace(/(.{4})(?=.)/g, '$1 ');
}

/** Checks a Pakistani IBAN. Returns the message to show, or undefined when it is valid. */
export function checkIban(value: string): string | undefined {
  const iban = normalizeIban(value);
  if (!iban.startsWith('PK')) return 'Start with PK, then enter the rest of your IBAN.';
  const missing = ibanLength - iban.length;
  if (missing > 0) {
    return `This IBAN is ${missing} ${missing === 1 ? 'character' : 'characters'} short. It should have 24.`;
  }
  if (missing < 0) return 'This IBAN is too long. It should have 24 characters.';
  if (!/^PK[0-9]{2}[A-Z]{4}[0-9A-Z]{16}$/.test(iban)) {
    return 'Check the letters and numbers against your bank app.';
  }
  return getRemainder(iban) === 1
    ? undefined
    : 'This IBAN is not valid. Check it against your bank app.';
}

/** The ISO 13616 checksum: letters become numbers (A is 10) and the remainder by 97 must be 1. */
function getRemainder(iban: string): number {
  const digits = [...iban.slice(4), ...iban.slice(0, 4)]
    .map((character) => parseInt(character, 36).toString())
    .join('');
  return [...digits].reduce((remainder, digit) => (remainder * 10 + Number(digit)) % 97, 0);
}
