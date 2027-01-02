// How the days and the weight of a lot are written. Every number comes from the API.
import type { LotRow, LotRules } from '@/types/lot';
import type { IsoDateTime } from '@/types/submission';
import { formatMomentDay } from '@/utils/moments';
import { formatDay } from '@/utils/pakistanTime';

const week = 7 * 24 * 60 * 60 * 1000;

/** Such as "Day 5 of 30". */
export function describeDays({ days }: LotRow, { lotDays }: LotRules): string {
  if (days === 0) return 'Opened today';
  return days > lotDays ? `Day ${days}` : `Day ${days} of ${lotDays}`;
}

/** Such as "Mon 4 Jan" when it is close, and otherwise "28 Jan". */
export function describeReadyDay({ readyAt }: LotRow, serverTime: IsoDateTime): string {
  const isClose = new Date(readyAt).getTime() - new Date(serverTime).getTime() < week;
  return isClose ? formatMomentDay(readyAt) : formatDay(readyAt);
}

/** Such as "16 devices" and "1 device". */
export function countDevices(count: number): string {
  return `${count} ${count === 1 ? 'device' : 'devices'}`;
}
