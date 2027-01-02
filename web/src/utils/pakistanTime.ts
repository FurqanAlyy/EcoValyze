// The same as mobile/src/utils/pakistanTime.ts. Both must stay the same: change them together.
import type { IsoDate, IsoDateTime } from '@/types/submission';

/** Pakistan is UTC+5 all year, so the phone's own time zone is never used. */
const offsetMilliseconds = 5 * 60 * 60 * 1000;
const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The UTC parts of the returned date are the time in Pakistan. */
function toPakistan(date: Date): Date {
  return new Date(date.getTime() + offsetMilliseconds);
}

/** "Good morning" from 5 am, "Good afternoon" from 12 pm and "Good evening" from 5 pm. */
export function getGreeting(now: Date): string {
  const hour = toPakistan(now).getUTCHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Such as "12 Dec". */
export function formatDay(value: IsoDateTime): string {
  const date = toPakistan(new Date(value));
  return `${date.getUTCDate()} ${months[date.getUTCMonth()]}`;
}

/** Such as "30 Dec 2026". */
export function formatDate(value: IsoDateTime): string {
  return `${formatDay(value)} ${toPakistan(new Date(value)).getUTCFullYear()}`;
}

/** Such as "9:00 am". */
export function formatTime(value: IsoDateTime): string {
  const date = toPakistan(new Date(value));
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes().toString().padStart(2, '0');
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? 'am' : 'pm'}`;
}

/** Such as "30 Dec 2026, 9:00 am". */
export function formatDateTime(value: IsoDateTime): string {
  return `${formatDate(value)}, ${formatTime(value)}`;
}

/** Such as "Sat" and "2 Jan". The date is already a day in Pakistan. */
export function getDateParts(value: IsoDate): { weekday: string; day: string } {
  const date = new Date(value);
  return {
    weekday: days[date.getUTCDay()],
    day: `${date.getUTCDate()} ${months[date.getUTCMonth()]}`,
  };
}

/** Such as "Sat 2 Jan". */
export function formatWeekday(value: IsoDate): string {
  const { weekday, day } = getDateParts(value);
  return `${weekday} ${day}`;
}

/** Midnight in Pakistan at the start of the given moment's day. */
export function startOfPakistanDay(now: Date): Date {
  const midnight = toPakistan(now).setUTCHours(0, 0, 0, 0);
  return new Date(midnight - offsetMilliseconds);
}

/** The day in Pakistan, such as "2027-01-02". */
export function toIsoDate(date: Date): IsoDate {
  return toPakistan(date).toISOString().slice(0, 10);
}
