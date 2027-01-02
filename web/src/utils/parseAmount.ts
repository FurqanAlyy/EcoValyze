/** What was typed, such as "100,000". NaN when it is not a whole number, which the rules refuse. */
export function parseAmount(text: string): number {
  const written = text.trim();
  return /^\d[\d,]*$/.test(written) ? Number(written.replaceAll(',', '')) : NaN;
}
