import { submissionStatusLabels } from '@/types/submission';
import { checkDocument, formatFileSize } from '@/utils/files';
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
  expect(checkDocument({ name, size })).toBe(message);
});

test('formats file sizes', () => {
  expect(formatFileSize(10)).toBe('1 KB');
  expect(formatFileSize(1_258_000)).toBe('1.2 MB');
});
