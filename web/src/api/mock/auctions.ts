// Mock only. The rules of a Dutch auction, which the backend needs too.
import type { Pkr } from '@/types/submission';

import type { Database, StoredAuction, StoredCompany } from './database';
import { atTime, getDay } from './dates';

const minute = 60 * 1000;

export type AuctionPhase = 'upcoming' | 'live' | 'sold' | 'stopped' | 'notSold';

/** An auction starts exactly at its start, and is over exactly at its closing time. */
export function getPhase(auction: StoredAuction, now: number): AuctionPhase {
  if (auction.sale) return 'sold';
  if (auction.stopped) return 'stopped';
  if (now >= auction.closesAt) return 'notSold';
  return now >= auction.startsAt ? 'live' : 'upcoming';
}

/** The price after that many drops. It never goes below the minimum. */
function getStep({ startsAt, startingPrice, drop, interval, minimum }: StoredAuction, drops: number) {
  return { price: Math.max(minimum, startingPrice - drops * drop), at: startsAt + drops * interval };
}

/** The price at a moment, the steps until then, and the next one. A drop counts from its moment on. */
export function getPrices(auction: StoredAuction, time: number) {
  const { startsAt, startingPrice, drop, interval, minimum, closesAt } = auction;
  const possible = Math.ceil((startingPrice - minimum) / drop);
  const drops = Math.min(possible, Math.max(0, Math.floor((time - startsAt) / interval)));
  const following = getStep(auction, drops + 1);
  return {
    price: getStep(auction, drops).price,
    steps: Array.from({ length: drops + 1 }, (_, index) => getStep(auction, index)),
    next: drops < possible && following.at < closesAt ? following : undefined,
  };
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
  auction.sale = { companyId, price, at: now };
  database.invoices.push({
    id: lot.replace('LOT', 'INV'),
    lot,
    companyId,
    buyer: toBuyer(company),
    amount: price,
    issuedAt: now,
    firstDueAt: getDueTime(now),
    dueAt: getDueTime(now),
    payments: [],
  });
  database.purchases.push({ lot, companyId, price, boughtAt: now });
}

/** A copy, so an invoice stays as it was when the company changes its details. */
export function toBuyer(company: StoredCompany | undefined) {
  if (!company) return { name: 'Sample company', address: '', ntn: '' };
  const { name, address, city, ntn } = company;
  return { name, address: `${address}, ${city}`, ntn };
}

/** Who had the lot before it was sold. */
export function getCustody({ lot, sealedOn }: StoredAuction) {
  const sealedDay = new Date(atTime(sealedOn, '12:00'));
  return {
    collectedFrom: getDay(sealedDay, -17),
    collectedTo: getDay(sealedDay, -1),
    receivedAt: atTime(getDay(sealedDay, -1), '18:20'),
    sealedAt: atTime(sealedOn, '16:10'),
    seal: `S-${String(400 + Number(lot.slice(4))).padStart(4, '0')}`,
  };
}

export const liveSamples = ['phones50A', 'laptops20A', 'phones40B'] as const;
type LiveSample = (typeof liveSamples)[number];
const livePlans: Record<
  LiveSample,
  { prices: Pick<StoredAuction, 'startingPrice' | 'drop' | 'minimum'>; every: number; open: number }
> = {
  phones50A: { prices: { startingPrice: 100000, drop: 2000, minimum: 70000 }, every: 5, open: 90 },
  laptops20A: { prices: { startingPrice: 176000, drop: 4000, minimum: 120000 }, every: 10, open: 120 },
  phones40B: { prices: { startingPrice: 78000, drop: 3000, minimum: 54000 }, every: 15, open: 180 },
};

/** Starts on a whole minute, so the times of the drops are exact. */
export function createLiveAuction(sample: LiveSample, number: number, start: number): StoredAuction {
  const { prices, every, open } = livePlans[sample];
  const startsAt = Math.floor(start / minute) * minute;
  return {
    lot: `LOT-${String(number).padStart(4, '0')}`,
    sample,
    sealedOn: getDay(new Date(startsAt), -2),
    startsAt,
    closesAt: startsAt + open * minute,
    interval: every * minute,
    ...prices,
  };
}

export function hasLiveAuction({ auctions }: Database, now: number): boolean {
  return auctions.some((auction) => getPhase(auction, now) === 'live');
}

/** LOT-0018 is in the admin designs, and is not auctioned yet. */
const lastDesignNumber = 18;

/** So there is always one live, at any hour. New numbers, so a sold lot is never sold again. */
export function openNewAuctions(database: Database, now: number): void {
  if (hasLiveAuction(database, now)) return;
  const numbers = database.auctions.map(({ lot }) => Number(lot.slice(4)));
  const last = Math.max(lastDesignNumber, ...numbers);
  database.auctions.push(
    ...liveSamples.map((sample, index) => createLiveAuction(sample, last + 1 + index, now)),
  );
}
