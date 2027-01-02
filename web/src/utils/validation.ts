// The same as mobile/src/utils/validation.ts. Both must stay the same: change them together.
/** Each check returns the message to show, or undefined when the value is fine. */
type FieldError = string | undefined;

export function checkFullName(value: string): FieldError {
  return value.trim() ? undefined : 'Enter your full name.';
}

export function checkEmail(value: string): FieldError {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim())
    ? undefined
    : 'Enter an email like name@example.com.';
}

/** Digits only, in the local format. Autofill often adds +92 in place of the first 0. */
export function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  const isInternational = value.trim().startsWith('+92') || digits.startsWith('0092');
  return isInternational ? digits.replace(/^(00)?92/, '0') : digits;
}

export function checkPhone(value: string): FieldError {
  const digits = normalizePhone(value);
  const missing = 11 - digits.length;
  if (missing > 0) {
    return `This number is ${missing} ${missing === 1 ? 'digit' : 'digits'} short. Enter 11 digits.`;
  }
  if (missing < 0) return 'This number is too long. Enter 11 digits.';
  return digits.startsWith('03') ? undefined : 'Enter a mobile number that starts with 03.';
}

export type PasswordRule = { label: string; met: boolean };

export function getPasswordRules(password: string): PasswordRule[] {
  return [
    { label: '8 characters or more', met: password.length >= 8 },
    { label: 'One capital letter', met: /[A-Z]/.test(password) },
    { label: 'One number', met: /[0-9]/.test(password) },
  ];
}

export function checkNewPassword(password: string): FieldError {
  return getPasswordRules(password).every((rule) => rule.met)
    ? undefined
    : 'Use a password that meets all three rules.';
}

export function checkPasswordMatch(password: string, confirmation: string): FieldError {
  return password === confirmation ? undefined : 'The passwords do not match.';
}

export function checkCode(code: string): FieldError {
  return code.length === 6 ? undefined : 'Enter all 6 digits.';
}
