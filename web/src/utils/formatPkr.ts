// The same as mobile/src/utils/formatPkr.ts. Both must stay the same: change them together.
/** Formats a whole number of rupees, for example `PKR 1,250`. */
export function formatPkr(amount: number): string {
  const digits = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `PKR ${digits}`;
}

/** Without the currency, for lines that add up to a total, such as `1,900` and `−220`. */
export function formatAmount(amount: number): string {
  const digits = formatPkr(Math.abs(amount)).replace('PKR ', '');
  return amount < 0 ? `−${digits}` : digits;
}
