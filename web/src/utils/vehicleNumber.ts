/** As in the design, such as "LEB-4827" or "LE 123". */
export function isVehicleNumber(value: string): boolean {
  return /^[A-Za-z]{2,4}[- ]?[0-9]{2,5}$/.test(value.trim());
}
