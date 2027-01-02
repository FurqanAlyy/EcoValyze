import type { IsoDateTime } from '@/types/submission';

import { formatTime, formatWeekday, toIsoDate } from './pakistanTime';

/** Such as "Wed 30 Dec". */
export function formatMomentDay(value: IsoDateTime): string {
  return formatWeekday(toIsoDate(new Date(value)));
}

/** Such as "Thu 31 Dec, 4:20 pm". */
export function formatMoment(value: IsoDateTime): string {
  return `${formatMomentDay(value)}, ${formatTime(value)}`;
}

/** Such as "Mon 4 Jan, 5 pm". */
export function formatDeadline(value: IsoDateTime): string {
  return formatMoment(value).replace(':00 ', ' ');
}

export function isSameDay(a: IsoDateTime, b: IsoDateTime): boolean {
  return toIsoDate(new Date(a)) === toIsoDate(new Date(b));
}

/** Such as "2 days 5 hours left". */
export function formatTimeLeft(milliseconds: number): string {
  const minutes = Math.max(0, Math.floor(milliseconds / 60_000));
  const count = (amount: number, noun: string) => `${amount} ${noun}${amount === 1 ? '' : 's'}`;
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return `${count(days, 'day')}${hours > 0 ? ` ${count(hours, 'hour')}` : ''} left`;
  if (hours > 0) return `${count(hours, 'hour')} left`;
  return minutes > 0 ? `${count(minutes, 'minute')} left` : 'Less than a minute left';
}
