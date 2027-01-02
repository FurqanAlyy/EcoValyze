import { normalizePhone } from './validation';

/** Each check returns the message to show, or undefined when the value is fine. */
type FieldError = string | undefined;

export function checkRequired(value: string, message: string): FieldError {
  return value.trim() ? undefined : message;
}

/** Such as "0098214". */
export function checkRegistrationNumber(value: string): FieldError {
  return /^\d{7}$/.test(value.trim()) ? undefined : 'Enter the 7 digits, such as 0098214.';
}

/** Such as "4120857-3". The dash can be left out when typing. */
export function normalizeNtn(value: string): string {
  return value.replace(/\s/g, '').replace(/^(\d{7})(\d)$/, '$1-$2');
}

export function checkNtn(value: string): FieldError {
  return /^\d{7}-\d$/.test(normalizeNtn(value))
    ? undefined
    : 'Enter 7 digits, a dash and 1 digit, such as 4120857-3.';
}

/** A mobile number or a landline with its city code, such as 042 00000000. */
export function checkCompanyPhone(value: string): FieldError {
  const digits = normalizePhone(value);
  const isPhone = digits.startsWith('03') ? digits.length === 11 : /^0[1-9]\d{8,9}$/.test(digits);
  return isPhone ? undefined : 'Enter the full number with its code, such as 042 00000000.';
}

/** Such as "7 Band Road, Lahore". The city is after the last comma. */
export function splitAddress(value: string): { address: string; city: string } {
  const comma = value.lastIndexOf(',');
  return { address: value.slice(0, comma).trim(), city: value.slice(comma + 1).trim() };
}

export function checkAddressWithCity(value: string): FieldError {
  const { address, city } = splitAddress(value);
  return value.includes(',') && address && city
    ? undefined
    : 'Enter the address and then the city, such as 7 Band Road, Lahore.';
}
