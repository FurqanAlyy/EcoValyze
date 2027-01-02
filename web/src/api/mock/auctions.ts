// Mock only. The rules of a Dutch auction, which the backend needs too.
import type { Pkr } from '@/types/submission';
import { getPrices, type AuctionPlan } from '@/utils/auctionPlan';

import type { Database, StoredAuction, StoredCompany } from './database';
import { atTime, getDay } from './dates';

const minute = 60 * 1000;

export type AuctionPhase =
  | 'draft'
  | 'cancelled'
  | 'upcoming'
  | 'live'
  | 'sold'
  | 'stopped'
  | 'notSold';

/** An auction starts exactly at its start, and is over exactly at its closing time. */
export function getPhase(auction: StoredAuction, now: number): AuctionPhase {
  if (auction.cancelled) return 'cancelled';
  if (auction.isDraft) return 'draft';
  if (auction.sale) return 'sold';
  if (auction.stopped) return 'stopped';
  if (now >= auction.closesAt) return 'notSold';
  return now >= auction.startsAt ? 'live' : 'upcoming';
}

/** Recyclers never learn about the other ones. */
export function isPublic(auction: StoredAuction): boolean {
  return !auction.isDraft && !auction.cancelled;
}

/** The one that keeps its lot from being in another auction. A sale does that by its invoice. */
export function findActiveAuction(
  { auctions }: Database,
  lot: string,
  now: number,
): StoredAuction | undefined {
  return auctions.find(
    (auction) =>
      auction.lot === lot && ['draft', 'upcoming', 'live'].includes(getPhase(auction, now)),
  );
}

/** Such as "AUC-0012", then "AUC-0012-2". An ID is never used again. */
export function getNextId(prefix: string, lot: string, used: readonly { lot: string }[]): string {
  const count = used.filter((item) => item.lot === lot).length;
  return `${prefix}${lot.slice(3)}${count > 0 ? `-${count + 1}` : ''}`;
}

/** The next start, price drop or closing. */
export function getNextChange(auction: StoredAuction, now: number): number | undefined {
  const phase = getPhase(auction, now);
  if (phase === 'upcoming') return auction.startsAt;
  return phase === 'live' ? (getPrices(auction, now).next?.at ?? auction.closesAt) : undefined;
}

/** As in the designs: 5 pm, two days later. */
export function getDueTime(soldAt: number): number {
  return new Date(atTime(getDay(new Date(soldAt), 2), '17:00')).getTime();
}

/** One sale, one invoice and one purchase, saved together. Check everything before this. */
export function sellLot(
  database: Database,
  auction: StoredAuction,
  companyId: string,
  price: Pkr,
  now: number,
): void {
  const { lot } = auction;
  const company = database.companies.find(({ id }) => id === companyId);
  const invoiceId = getNextId('INV', lot, database.invoices);
  auction.sale = { companyId, price, at: now };
  auction.version += 1;
  auction.lastAction = undefined;
  database.invoices.push({
    id: invoiceId,
    version: 1,
    lot,
    auctionId: auction.id,
    reference: getNextId('LOT', lot, database.invoices),
    companyId,
    buyer: toBuyer(company),
    amount: price,
    issuedAt: now,
    firstDueAt: getDueTime(now),
    dueAt: getDueTime(now),
    payments: [],
  });
  database.purchases.push({ invoiceId, lot, companyId, price, boughtAt: now });
}

/** A copy, so an invoice stays as it was when the company changes its details. */
export function toBuyer(company: StoredCompany | undefined) {
  // The only sample company that buys on the demo page and has no account.
  if (!company) return { name: 'Margalla Recycling', address: 'Lahore', ntn: '4200316-5' };
  const { name, address, city, ntn } = company;
  return { name, address: `${address}, ${city}`, ntn };
}

export const liveSamples = ['phones50A', 'laptops20A', 'phones40B'] as const;
type LiveSample = (typeof liveSamples)[number];
const livePlans: Record<
  LiveSample,
  { prices: Pick<AuctionPlan, 'startingPrice' | 'drop' | 'minimum'>; every: number; open: number }
> = {
  phones50A: { prices: { startingPrice: 100000, drop: 2000, minimum: 70000 }, every: 5, open: 90 },
  laptops20A: { prices: { startingPrice: 176000, drop: 4000, minimum: 120000 }, every: 10, open: 120 },
  phones40B: { prices: { startingPrice: 78000, drop: 3000, minimum: 54000 }, every: 15, open: 180 },
};

/** Starts on a whole minute, so the times of the drops are exact. */
export function createLiveAuction(
  sample: LiveSample,
  { id, lot, seal }: Pick<StoredAuction, 'id' | 'lot' | 'seal'>,
  start: number,
): StoredAuction {
  const { prices, every, open } = livePlans[sample];
  const startsAt = Math.floor(start / minute) * minute;
  return {
    id,
    version: 1,
    lot,
    seal,
    demo: sample,
    startsAt,
    closesAt: startsAt + open * minute,
    interval: every * minute,
    ...prices,
  };
}
