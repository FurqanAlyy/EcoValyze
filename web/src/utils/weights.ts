/** Such as "0.19" or "0,19" kilograms, in whole grams. Undefined when it is not a weight. */
export function parseKilograms(text: string): number | undefined {
  const written = text.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,3})?$/.test(written)) return undefined;
  const grams = Math.round(Number(written) * 1000);
  return grams > 0 ? grams : undefined;
}

/** One device, such as "0.203 kg". */
export function formatDeviceWeight(grams: number): string {
  return `${(grams / 1000).toFixed(3)} kg`;
}

/** A whole lot. With grams only when one decimal is not exact, such as "9.9 kg" and "9.945 kg". */
export function formatLotWeight(grams: number): string {
  return grams % 100 === 0 ? `${(grams / 1000).toFixed(1)} kg` : formatDeviceWeight(grams);
}

/** For a list, where one decimal is enough, such as "26.9 kg". */
export function formatRoundedWeight(grams: number): string {
  return `${(grams / 1000).toFixed(1)} kg`;
}
