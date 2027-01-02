import { submissionStatusLabels } from '@/types/submission';
import { checkCompanyPhone, checkNtn, checkRegistrationNumber } from '@/utils/companyValidation';
import { checkFile, checkNameAndSize, formatFileSize } from '@/utils/files';
import { formatPkr } from '@/utils/formatPkr';
import { formatDateTime } from '@/utils/pakistanTime';
import { submissionStatusTones } from '@/utils/statusTones';

test('formats money and Pakistan time', () => {
  expect(formatPkr(1250)).toBe('PKR 1,250');
  expect(formatDateTime('2026-12-31T20:30:00Z')).toBe('1 Jan 2027, 1:30 am');
});

test('every status has a tone', () => {
  expect(Object.keys(submissionStatusTones)).toEqual(Object.keys(submissionStatusLabels));
});

test.each([
  ['deed.PDF', 1000, undefined],
  ['deed.pdf', 10 * 1024 * 1024, undefined],
  ['deed.pdf', 10 * 1024 * 1024 + 1, 'This file is over 10 MB. Choose a smaller one.'],
  ['deed.docx', 1000, '.docx files are not accepted. Choose a PDF, JPG or PNG.'],
  ['deed', 1000, 'This file type is not accepted. Choose a PDF, JPG or PNG.'],
])('checks the document %s of %d bytes', (name, size, message) => {
  expect(checkNameAndSize({ name, size })).toBe(message);
});

test('formats file sizes', () => {
  expect(formatFileSize(10)).toBe('1 KB');
  expect(formatFileSize(1_258_000)).toBe('1.2 MB');
});

test.each([
  ['real.pdf', '%PDF-1.7', true],
  ['real.JPG', '\xff\xd8\xff\xe0', true],
  ['real.png', '\x89PNG\r\n\x1a\n', true],
  ['notes.pdf', 'Just some text', false],
  ['photo.png', '\xff\xd8\xff\xe0', false],
  ['empty.pdf', '', false],
])('checks what is really in %s', async (name, content, isFine) => {
  const file = new File([Uint8Array.from(content, (letter) => letter.charCodeAt(0))], name);
  const message = await checkFile(file);
  if (isFine) expect(message).toBeUndefined();
  else expect(message).toMatch(/^This is not a real (PDF|PNG) file\./);
});

test('checks the numbers of a company', () => {
  for (const ntn of ['4120857-3', '41208573', ' 4120857 - 3 ']) {
    expect(checkNtn(ntn)).toBeUndefined();
  }
  for (const ntn of ['', '4120857', '412085-73', '4120857-33']) expect(checkNtn(ntn)).toBeDefined();
  expect(checkRegistrationNumber('0098214')).toBeUndefined();
  for (const number of ['98214', '009821a', '00982145']) {
    expect(checkRegistrationNumber(number)).toBeDefined();
  }
  for (const phone of ['042 00000000', '+92 42 00000000', '0300 0000000']) {
    expect(checkCompanyPhone(phone)).toBeUndefined();
  }
  for (const phone of ['', '0300 000000', '00000000000', '12345']) {
    expect(checkCompanyPhone(phone)).toBeDefined();
  }
});
