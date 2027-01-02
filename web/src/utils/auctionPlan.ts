// The rules of a Dutch auction. The form, the live auction and the mock server all use these, so the
// price that an admin sees before is the one that recyclers get. The backend needs the same.
import type { Pkr } from '@/types/submission';

const minute = 60 * 1000;

/** Times are in milliseconds. */
export type AuctionPlan = {
  startsAt: number;
  closesAt: number;
  startingPrice: Pkr;
  drop: Pkr;
  /** The time between two drops. */
  interval: number;
  minimum: Pkr;
};

/** The minutes between two drops that can be chosen. */
export const dropMinutes = [5, 10, 15, 30] as const;

/** The price after that many drops. It never goes below the minimum. */
function getStep({ startsAt, startingPrice, drop, interval, minimum }: AuctionPlan, drops: number) {
  return { price: Math.max(minimum, startingPrice - drops * drop), at: startsAt + drops * interval };
}

/** How many drops it takes to reach the minimum. */
export function countDrops({ startingPrice, minimum, drop }: AuctionPlan): number {
  return Math.ceil((startingPrice - minimum) / drop);
}

/** The price at a moment, the steps until then, and the next one. A drop counts from its moment on. */
export function getPrices(plan: AuctionPlan, time: number) {
  const { startsAt, interval, closesAt } = plan;
  const possible = countDrops(plan);
  const drops = Math.min(possible, Math.max(0, Math.floor((time - startsAt) / interval)));
  const following = getStep(plan, drops + 1);
  return {
    price: getStep(plan, drops).price,
    steps: Array.from({ length: drops + 1 }, (_, index) => getStep(plan, index)),
    next: drops < possible && following.at < closesAt ? following : undefined,
  };
}

/** What it does when nobody accepts. Only for admins, because it can show the minimum. */
export function getWholeCourse(plan: AuctionPlan) {
  const { price, steps } = getPrices(plan, plan.closesAt - 1);
  return { lastPrice: price, steps, reachesMinimum: price === plan.minimum };
}

export type PlanField = 'startingPrice' | 'minimum' | 'drop' | 'interval' | 'startsAt' | 'closesAt';

const isAmount = (value: number) => Number.isSafeInteger(value) && value > 0;

/** What is wrong with a plan, for each field. Empty when it can be saved. */
export function checkPlan(plan: AuctionPlan, now: number): Partial<Record<PlanField, string>> {
  const { startingPrice, minimum, drop, interval, startsAt, closesAt } = plan;
  const amount = 'Enter a whole amount in PKR.';
  const errors: Partial<Record<PlanField, string>> = {};
  if (!isAmount(startingPrice)) errors.startingPrice = amount;
  if (!isAmount(minimum)) errors.minimum = amount;
  else if (isAmount(startingPrice) && minimum >= startingPrice) {
    errors.minimum = 'The minimum must be below the starting price.';
  }
  if (!isAmount(drop)) errors.drop = amount;
  else if (!errors.startingPrice && !errors.minimum && drop > startingPrice - minimum) {
    errors.drop = 'The price drop is larger than the gap between the two prices.';
  }
  if (!dropMinutes.some((minutes) => minutes * minute === interval)) {
    errors.interval = 'Choose how often the price drops.';
  }
  if (!Number.isFinite(startsAt)) errors.startsAt = 'Choose a start.';
  else if (startsAt <= now) errors.startsAt = 'The start must be in the future.';
  if (!Number.isFinite(closesAt)) errors.closesAt = 'Choose a closing time.';
  else if (closesAt <= startsAt) errors.closesAt = 'The closing time must be after the start.';
  return errors;
}
