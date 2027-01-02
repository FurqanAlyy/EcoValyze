/** The box of the design. Every point of a signature is inside it. */
export const signatureSize = { width: 432, height: 112 };

/** Long enough for any real signature. */
const maxLength = 20_000;

/**
 * True for a drawn line, as the path of an SVG: "M" starts a stroke and "L" goes on. A few dots are
 * not a signature. Nothing else can be in it, because it is printed later.
 */
export function isSignature(path: string): boolean {
  if (path.length > maxLength || !/^M\d{1,3} \d{1,3}( [ML]\d{1,3} \d{1,3})*$/.test(path)) return false;
  const numbers = (path.match(/\d+/g) ?? []).map(Number);
  const isInside = numbers.every(
    (value, index) => value <= (index % 2 === 0 ? signatureSize.width : signatureSize.height),
  );
  return isInside && (path.match(/L/g) ?? []).length >= 5;
}
