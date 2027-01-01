/** Formats a whole number of rupees, for example `PKR 1,250`. */
export function formatPkr(amount: number): string {
  const digits = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `PKR ${digits}`;
}
