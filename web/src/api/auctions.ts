// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// Every answer is built field by field, so the minimum price can never be in one.
import { tokenStore } from '@/auth/tokenStore';
import {
  type AuctionDetails,
  type AuctionRow,
  type AuctionStage,
  type AuctionState,
  type BuyerBlock,
  type LotDevice,
  type PriceStep,
  type ServerMoment,
} from '@/types/auction';
import type { ListPage, ListQuery } from '@/types/list';
import type { Result } from '@/types/result';
import type { Pkr } from '@/types/submission';
import { getPrices } from '@/utils/auctionPlan';

import { findCurrentCompany, getBuyerBlock } from './mock/access';
import {
  getNextChange,
  getPhase,
  isPublic,
  sellLot,
} from './mock/auctions';
import { getServerTime } from './mock/clock';
import { readDatabase, updateDatabase, type Database, type StoredAuction } from './mock/database';
import { bankAccount, getInvoiceStatus } from './mock/payments';
import { queryList } from './mock/queryList';
import { fail, isOffline, mockDelay, succeed } from './mock/server';
import { countConditions, getAuctionedLot } from './mock/warehouse';

/** A lower price, or none of these, means that nothing was sold. */
export type AcceptError =
  | 'notFound'
  | 'notStarted'
  | 'closed'
  | 'stopped'
  | 'sold'
  | BuyerBlock
  | 'notAllowed'
  | 'network';
export type AcceptAnswer =
  | { status: 'won'; price: Pkr }
  /** Nothing was accepted. Show this price and ask again. */
  | { status: 'priceChanged'; price: Pkr };

export async function getAuctions(
  query: ListQuery,
): Promise<Result<ListPage<AuctionRow> & ServerMoment, 'notAllowed' | 'network'>> {
  await mockDelay(200);
  if (isOffline()) return fail('network');
  const database = await readDatabase();
  const company = findCurrentCompany(database);
  if (!company) return fail('notAllowed');
  const now = getServerTime();
  const rows = database.auctions
    .filter(isPublic)
    .sort((a, b) => getOrder(a, now) - getOrder(b, now) || a.lot.localeCompare(b.lot))
    .map((auction) => toRow(database, auction, company.id, now));
  const isStage = (stage: AuctionStage) => (row: AuctionRow) => row.stage === stage;
  const page = queryList(rows, query, {
    searchIn: ({ lot }) => [lot],
    tabs: { live: isStage('live'), upcoming: isStage('upcoming'), closed: isStage('closed') },
    filters: { category: (row, value) => row.category === value },
  });
  const changes = database.auctions.filter(isPublic).flatMap((auction) => getNextChange(auction, now) ?? []);
  return succeed({
    ...page,
    serverTime: toIso(now),
    nextChangeAt: changes.length > 0 ? toIso(Math.min(...changes)) : undefined,
  });
}

/** `key`: the ID of an auction, or a lot for its newest one. */
export async function getAuction(
  key: string,
): Promise<Result<AuctionDetails, 'notFound' | 'notAllowed' | 'network'>> {
  await mockDelay(200);
  if (isOffline()) return fail('network');
  const database = await readDatabase();
  const company = findCurrentCompany(database);
  if (!company) return fail('notAllowed');
  const auction = findAuction(database, key);
  if (!auction) return fail('notFound');
  const now = getServerTime();
  const nextChange = getNextChange(auction, now);
  const { category, weightKg, devices, photos, custody } = getAuctionedLot(database, auction);
  return succeed({
    id: auction.id,
    lot: auction.lot,
    category,
    deviceCount: devices.length,
    weightKg,
    startingPrice: auction.startingPrice,
    startsAt: toIso(auction.startsAt),
    closesAt: toIso(auction.closesAt),
    state: toState(database, auction, company.id, now),
    buyer: { companyName: company.name, blockedBy: getBuyerBlock(database, company) },
    contents: countContents(devices),
    photos,
    custody,
    serverTime: toIso(now),
    nextChangeAt: nextChange === undefined ? undefined : toIso(nextChange),
  });
}

/** The reference, model and condition of every device. Never anything about the customer. */
export async function getLotDevices(
  key: string,
): Promise<Result<LotDevice[], 'notFound' | 'notAllowed' | 'network'>> {
  await mockDelay();
  if (isOffline()) return fail('network');
  const database = await readDatabase();
  if (!findCurrentCompany(database)) return fail('notAllowed');
  const auction = findAuction(database, key);
  return auction ? succeed(getAuctionedLot(database, auction).devices) : fail('notFound');
}

/**
 * Accepts the price that the recycler saw. Only the first company wins. Sending it again, such as
 * after a lost answer, returns the same sale.
 */
export async function acceptPrice(
  key: string,
  seenPrice: Pkr,
): Promise<Result<AcceptAnswer, AcceptError>> {
  const token = tokenStore.read();
  await mockDelay();
  if (isOffline()) return fail('network');
  return updateDatabase((database) => {
    const now = getServerTime();
    const company = findCurrentCompany(database, token);
    if (!company) return fail('notAllowed');
    const auction = findAuction(database, key);
    if (!auction) return fail('notFound');
    if (auction.sale?.companyId === company.id) {
      return succeed({ status: 'won', price: auction.sale.price });
    }
    const phase = getPhase(auction, now);
    // Neither can be found here.
    if (phase === 'draft' || phase === 'cancelled') return fail('notFound');
    if (phase !== 'live') return fail(phaseErrors[phase]);
    const block = getBuyerBlock(database, company);
    if (block) return fail(block);
    const { price } = getPrices(auction, now);
    if (price !== seenPrice) return succeed({ status: 'priceChanged', price });
    sellLot(database, auction, company.id, price, now);
    return succeed({ status: 'won', price });
  });
}

const phaseErrors = {
  upcoming: 'notStarted',
  notSold: 'closed',
  stopped: 'stopped',
  sold: 'sold',
} as const;

/** Only one that recyclers may know about. */
function findAuction({ auctions }: Database, key: string): StoredAuction | undefined {
  return (
    auctions.find((auction) => auction.id === key && isPublic(auction)) ??
    auctions.findLast((auction) => auction.lot === key && isPublic(auction))
  );
}

function findInvoiceOf({ invoices }: Database, { id }: StoredAuction) {
  return invoices.find(({ auctionId }) => auctionId === id);
}

/** When it ended, if it did. */
function getEnd(auction: StoredAuction): number {
  return auction.sale?.at ?? auction.stopped?.at ?? auction.closesAt;
}

/** Closed: the latest first. Upcoming: the next first. */
function getOrder(auction: StoredAuction, now: number): number {
  const phase = getPhase(auction, now);
  if (phase === 'live') return 0;
  return phase === 'upcoming' ? auction.startsAt : -getEnd(auction);
}

function toRow(
  database: Database,
  auction: StoredAuction,
  companyId: string,
  now: number,
): AuctionRow {
  const { id, lot, startingPrice, startsAt, closesAt, sale } = auction;
  const { category, weightKg, photo, devices } = getAuctionedLot(database, auction);
  const summary = { id, lot, category, weightKg, photo, deviceCount: devices.length };
  const phase = getPhase(auction, now);
  if (phase === 'upcoming') {
    return { ...summary, stage: 'upcoming', startingPrice, startsAt: toIso(startsAt) };
  }
  if (phase === 'live') {
    const { price, next } = getPrices(auction, now);
    return {
      ...summary,
      stage: 'live',
      price,
      nextPriceAt: next && toIso(next.at),
      closesAt: toIso(closesAt),
    };
  }
  const wasCancelled = findInvoiceOf(database, auction)?.cancelledAt !== undefined;
  const ownResult = wasCancelled ? 'saleCancelled' : 'boughtByYou';
  return {
    ...summary,
    stage: 'closed',
    result: !sale ? 'notSold' : sale.companyId === companyId ? ownResult : 'otherCompany',
    finalPrice: sale?.price,
    closedAt: toIso(getEnd(auction)),
  };
}

function toState(
  database: Database,
  auction: StoredAuction,
  companyId: string,
  now: number,
): AuctionState {
  const { sale, stopped } = auction;
  const endedAt = toIso(getEnd(auction));
  if (sale?.companyId === companyId) {
    const invoice = findInvoiceOf(database, auction);
    return {
      status: 'won',
      price: sale.price,
      endedAt,
      payment: {
        invoiceId: invoice?.id ?? '',
        status: invoice ? getInvoiceStatus(invoice, now) : 'due',
        payBy: toIso(invoice?.dueAt ?? sale.at),
        payTo: bankAccount.name,
        iban: bankAccount.iban,
        reference: invoice?.reference ?? auction.lot,
      },
    };
  }
  if (sale) return { status: 'lost', price: sale.price, endedAt, steps: toSteps(auction, sale.at) };
  if (stopped) return { status: 'stopped', endedAt, reason: stopped.reason };
  const phase = getPhase(auction, now);
  if (phase === 'notSold') return { status: 'notSold', endedAt };
  if (phase === 'upcoming') return { status: 'upcoming' };
  const { price, next } = getPrices(auction, now);
  return { status: 'live', price, next: next && toStep(next), steps: toSteps(auction, now) };
}

function toSteps(auction: StoredAuction, time: number): [PriceStep, ...PriceStep[]] {
  const [, ...later] = getPrices(auction, time).steps;
  const start = { price: auction.startingPrice, at: auction.startsAt };
  return [toStep(start), ...later.map(toStep)];
}

function toStep({ price, at }: { price: Pkr; at: number }): PriceStep {
  return { price, at: toIso(at) };
}

function countContents(devices: readonly LotDevice[]): AuctionDetails['contents'] {
  const models = [...new Set(devices.map(({ model }) => model))]
    .map((name) => devices.filter(({ model }) => model === name))
    .sort((a, b) => b.length - a.length);
  const count = (model: string, list: readonly LotDevice[]) => ({
    model,
    counts: countConditions(list),
  });
  const others = models.slice(4).flat();
  return [
    ...models.slice(0, 4).map((list) => count(list[0]?.model ?? '', list)),
    ...(others.length > 0 ? [count('Other models', others)] : []),
  ];
}

function toIso(time: number): string {
  return new Date(time).toISOString();
}
