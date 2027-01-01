import {
  formatDateTime,
  formatDay,
  getDateParts,
  getGreeting,
  startOfPakistanDay,
  toIsoDate,
} from '../pakistanTime';

test.each([
  ['04:59', 'Good evening'],
  ['05:00', 'Good morning'],
  ['11:59', 'Good morning'],
  ['12:00', 'Good afternoon'],
  ['16:59', 'Good afternoon'],
  ['17:00', 'Good evening'],
  ['23:59', 'Good evening'],
  ['00:00', 'Good evening'],
])('at %s in Pakistan the greeting is "%s"', (time, greeting) => {
  expect(getGreeting(new Date(`2027-01-02T${time}:00+05:00`))).toBe(greeting);
});

test('the greeting uses Pakistan time, not the time zone of the date', () => {
  // 1 am in London is 6 am in Lahore.
  expect(getGreeting(new Date('2027-01-02T01:00:00Z'))).toBe('Good morning');
});

test('a day is the day in Pakistan', () => {
  expect(formatDay('2026-12-12T16:05:00+05:00')).toBe('12 Dec');
  expect(formatDay('2026-12-31T20:00:00Z')).toBe('1 Jan');
});

test('a full date and time is the time in Pakistan', () => {
  expect(formatDateTime('2026-12-30T04:00:00Z')).toBe('30 Dec 2026, 9:00 am');
  expect(formatDateTime('2027-01-04T13:12:00Z')).toBe('4 Jan 2027, 6:12 pm');
  expect(formatDateTime('2026-12-31T19:05:00Z')).toBe('1 Jan 2027, 12:05 am');
});

test('a day starts at midnight in Pakistan', () => {
  const lateEvening = new Date('2027-01-01T19:30:00Z');
  expect(toIsoDate(lateEvening)).toBe('2027-01-02');
  expect(startOfPakistanDay(lateEvening).toISOString()).toBe('2027-01-01T19:00:00.000Z');
  expect(getDateParts('2027-01-02')).toEqual({ weekday: 'Sat', day: '2 Jan' });
});
