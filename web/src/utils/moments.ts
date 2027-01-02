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
