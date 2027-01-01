import {
  checkCode,
  checkEmail,
  checkFullName,
  checkNewPassword,
  checkPasswordMatch,
  checkPhone,
  normalizePhone,
} from '../validation';

test('full name is required', () => {
  expect(checkFullName('   ')).toBe('Enter your full name.');
  expect(checkFullName('Ayesha Khan')).toBeUndefined();
});

test.each(['', 'ayesha', 'ayesha@example', '@example.com', 'a b@example.com', 'a@b@example.com'])(
  'rejects the email "%s"',
  (email) => expect(checkEmail(email)).toBe('Enter an email like name@example.com.'),
);

test('accepts an email, including one with a space added by autofill', () => {
  expect(checkEmail('ayesha.khan@example.com')).toBeUndefined();
  expect(checkEmail('ayesha.khan@example.com ')).toBeUndefined();
});

test.each([
  ['', 'This number is 11 digits short. Enter 11 digits.'],
  ['0300 00000', 'This number is 2 digits short. Enter 11 digits.'],
  ['0300 000000', 'This number is 1 digit short. Enter 11 digits.'],
  ['0300 00000000', 'This number is too long. Enter 11 digits.'],
  ['04200000000', 'Enter a mobile number that starts with 03.'],
])('rejects the phone "%s"', (phone, message) => expect(checkPhone(phone)).toBe(message));

test.each(['03000000000', '0300 0000000', '0300-0000000', '+92 300 0000000', '00923000000000'])(
  'accepts the phone "%s" and saves it in the local format',
  (phone) => {
    expect(checkPhone(phone)).toBeUndefined();
    expect(normalizePhone(phone)).toBe('03000000000');
  },
);

test.each(['', 'Short1', 'nocapital1', 'NoNumberHere'])('rejects the password "%s"', (password) =>
  expect(checkNewPassword(password)).toBe('Use a password that meets all three rules.'),
);

test('accepts a password that meets every rule', () => {
  expect(checkNewPassword('Lahore2026')).toBeUndefined();
});

test('passwords must match', () => {
  expect(checkPasswordMatch('Lahore2026', 'Lahore202')).toBe('The passwords do not match.');
  expect(checkPasswordMatch('Lahore2026', 'Lahore2026')).toBeUndefined();
});

test('a code has 6 digits', () => {
  expect(checkCode('482')).toBe('Enter all 6 digits.');
  expect(checkCode('482913')).toBeUndefined();
});
