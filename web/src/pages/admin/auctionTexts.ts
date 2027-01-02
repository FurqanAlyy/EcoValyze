import type { LotCost } from '@/types/adminAuction';
import type { IsoDate, Pkr } from '@/types/submission';
import { dropMinutes, getWholeCourse, type AuctionPlan } from '@/utils/auctionPlan';
import { formatPkr } from '@/utils/formatPkr';
import { formatTime, toIsoDate } from '@/utils/pakistanTime';
import { parseAmount } from '@/utils/parseAmount';

const minute = 60 * 1000;
export const toIso = (time: number) => new Date(time).toISOString();

/** What the form holds. Amounts are typed, such as "100,000". */
export type AuctionValues = {
  lot: string;
  startingPrice: string;
  minimum: string;
  drop: string;
  interval: string;
  day: string;
  startsAt: string;
  closesAt: string;
};

/** Each of them as in the design, from 9 am to 6 pm. */
export const timeOptions = Array.from({ length: 37 }, (_, index) => {
  const minutes = 9 * 60 + index * 15;
  const value = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  return { value, label: formatTime(`2027-01-01T${value}:00+05:00`) };
});
export const intervalOptions = dropMinutes.map((minutes) => ({
  value: String(minutes),
  label: `${minutes} minutes`,
}));

/** A time in Pakistan, whatever the time zone of the computer is. */
const toTime = (day: string, time: string) =>
  day && time ? new Date(`${day}T${time}:00+05:00`).getTime() : NaN;

export function toPlan(values: AuctionValues): AuctionPlan {
  return {
    startingPrice: parseAmount(values.startingPrice),
    minimum: parseAmount(values.minimum),
    drop: parseAmount(values.drop),
    interval: Number(values.interval) * minute,
    startsAt: toTime(values.day, values.startsAt),
    closesAt: toTime(values.day, values.closesAt),
  };
}

export function toValues(lot: string, plan: AuctionPlan, days: readonly IsoDate[]): AuctionValues {
  const amount = (value: Pkr) => formatPkr(value).replace('PKR ', '');
  const clock = (time: number) => new Date(time + 5 * 60 * minute).toISOString().slice(11, 16);
  const day = toIsoDate(new Date(plan.startsAt));
  return {
    lot,
    startingPrice: amount(plan.startingPrice),
    minimum: amount(plan.minimum),
    drop: amount(plan.drop),
    interval: String(plan.interval / minute),
    // A day that passed has to be chosen again.
    day: days.includes(day) ? day : '',
    startsAt: clock(plan.startsAt),
    closesAt: clock(plan.closesAt),
  };
}

/** Two things that are allowed, and that an admin must know before. */
export function getWarnings(plan: AuctionPlan, { paid, unpaid }: LotCost) {
  const cost = paid + unpaid;
  const { reachesMinimum, lastPrice } = getWholeCourse(plan);
  const what =
    unpaid > 0
      ? `${formatPkr(cost)} that the devices cost, with ${formatPkr(unpaid)} still to pay`
      : `${formatPkr(cost)} paid to customers`;
  return {
    belowCost:
      plan.minimum < cost
        ? `This is ${formatPkr(cost - plan.minimum)} less than the ${what}. You could sell at a loss.`
        : undefined,
    aboveCost: `Minimum is ${formatPkr(plan.minimum - cost)} above the ${what}.`,
    closesEarly: reachesMinimum
      ? undefined
      : `The last price is ${formatPkr(lastPrice)}, and not the minimum of ${formatPkr(plan.minimum)}.`,
  };
}

/** The headline and the sentence of the design. */
export function describeCourse(plan: AuctionPlan): { headline: string; detail: string } {
  const { reachesMinimum, lastPrice, steps } = getWholeCourse(plan);
  const closes = formatTime(toIso(plan.closesAt));
  const last = steps.at(-1);
  if (!reachesMinimum || !last) {
    return {
      headline: 'Closes before it reaches the minimum',
      detail: `The last price is ${formatPkr(lastPrice)} when it closes at ${closes}.`,
    };
  }
  const drops = steps.length - 1;
  return {
    headline: `Reaches the minimum at ${formatTime(toIso(last.at))}`,
    detail: `${drops} price ${drops === 1 ? 'drop' : 'drops'}, then ${formatPkr(lastPrice)} until it closes at ${closes}.`,
  };
}

/** A few moments of the auction with their prices, and the last price. */
export function getKeyMoments(plan: AuctionPlan): { time: string; price: string }[] {
  const { steps, reachesMinimum } = getWholeCourse(plan);
  const last = steps.length - 1;
  const indexes = [...new Set([0, Math.round(last / 3), Math.round((last * 2) / 3), last])];
  const moments = indexes.flatMap((index) => {
    const step = steps[index];
    return step ? [{ time: formatTime(toIso(step.at)), price: formatPkr(step.price) }] : [];
  });
  const end = steps[last];
  return reachesMinimum || !end
    ? moments
    : [...moments, { time: 'At closing', price: formatPkr(end.price) }];
}

export const describeDrop = ({ drop, interval }: AuctionPlan) =>
  `${formatPkr(drop)} every ${interval / minute} minutes`;
