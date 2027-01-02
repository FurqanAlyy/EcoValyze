// The same as mobile/src/utils/formatPhone.ts. Both must stay the same: change them together.
/** Such as "0300 0000000" for a mobile and "042 00000000" for a landline. */
export function formatPhone(phone: string): string {
  const codeLength = phone.startsWith('03') ? 4 : 3;
  return `${phone.slice(0, codeLength)} ${phone.slice(codeLength)}`;
}
