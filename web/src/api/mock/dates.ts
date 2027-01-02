// Mock only. Every sample date is counted from today in Pakistan, so the demo works on any day.
import type { IsoDate, IsoDateTime } from '@/types/submission';
import { startOfPakistanDay, toIsoDate } from '@/utils/pakistanTime';

const day = 24 * 60 * 60 * 1000;

/** Such as -1 for yesterday. */
export function getDay(now: Date, offset: number): IsoDate {
  return toIsoDate(new Date(startOfPakistanDay(now).getTime() + offset * day));
}

/** A time in Pakistan on that day, such as "18:10". */
export function atTime(date: IsoDate, time: string): IsoDateTime {
  return `${date}T${time}:00+05:00`;
}
