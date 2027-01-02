/** Such as "Ayesha" for "Ayesha Khan". */
export function getFirstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0];
}
