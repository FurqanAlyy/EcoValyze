import type { IsoDate } from '@/types/submission';

import { toIsoDate } from './pakistanTime';

/** From this many days before, the profile warns that a document expires. */
const warningDays = 30;
const day = 24 * 60 * 60 * 1000;

/** Whole days in Pakistan. 0 on the last day, when it is still valid, and negative after it. */
export function getDaysLeft(expiresOn: IsoDate, now: number): number {
  const today = toIsoDate(new Date(now));
  return Math.round((Date.parse(expiresOn) - Date.parse(today)) / day);
}

/** Such as "Expires in 16 days", or undefined when it is still far away. */
export function describeExpiry(daysLeft: number | undefined): string | undefined {
  if (daysLeft === undefined || daysLeft > warningDays) return undefined;
  if (daysLeft < 0) return 'Expired';
  if (daysLeft === 0) return 'Expires today';
  return `Expires in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`;
}
