// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// Every answer is built field by field, so the minimum price can never be in one.
import { tokenStore } from '@/auth/tokenStore';
import {
  deviceConditions,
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

import { findCurrentCompany, getBuyerBlock } from './mock/access';
import {
  getNextChange,
  getPhase,
  getPrices,
  hasLiveAuction,
  openNewAuctions,
  sellLot,
} from './mock/auctions';
import { getServerTime } from './mock/clock';
import { readDatabase, updateDatabase, type Database, type StoredAuction } from './mock/database';
import { atTime, getDay } from './mock/dates';
import { createDevices, lotPhotos, sampleLots } from './mock/lots';
import { queryList } from './mock/queryList';
import { fail, isOffline, mockDelay, succeed } from './mock/server';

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
  const database = await readWithLiveAuction();
  const company = findCurrentCompany(database);
  if (!company) return fail('notAllowed');
  const now = getServerTime();
  const rows = [...database.auctions]
    .sort((a, b) => getOrder(a, now) - getOrder(b, now) || a.lot.localeCompare(b.lot))
    .map((auction) => toRow(auction, company.id, now));
  const isStage = (stage: AuctionStage) => (row: AuctionRow) => row.stage === stage;
  const page = queryList(rows, query, {
    searchIn: ({ lot }) => [lot],
    tabs: { live: isStage('live'), upcoming: isStage('upcoming'), closed: isStage('closed') },
    filters: { category: (row, value) => row.category === value },
  });
  const changes = database.auctions.flatMap((auction) => getNextChange(auction, now) ?? []);
  return succeed({
    ...page,
    serverTime: toIso(now),
    nextChangeAt: changes.length > 0 ? toIso(Math.min(...changes)) : undefined,
  });
}

export async function getAuction(
  lot: string,
): Promise<Result<AuctionDetails, 'notFound' | 'notAllowed' | 'network'>> {
  await mockDelay(200);
  if (isOffline()) return fail('network');
  const database = await readWithLiveAuction();
  const company = findCurrentCompany(database);
  if (!company) return fail('notAllowed');
  const auction = findAuction(database, lot);
  if (!auction) return fail('notFound');
  const now = getServerTime();
  const nextChange = getNextChange(auction, now);
  const { category, weightKg } = sampleLots[auction.sample];
  const devices = createDevices(auction.lot, auction.sample);
  const sealedDay = new Date(atTime(auction.sealedOn, '12:00'));
  return succeed({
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
    photos: lotPhotos[category],
    custody: {
      collectedFrom: getDay(sealedDay, -17),
      collectedTo: getDay(sealedDay, -1),
      receivedAt: atTime(getDay(sealedDay, -1), '18:20'),
      sealedAt: atTime(auction.sealedOn, '16:10'),
      seal: `S-${String(400 + Number(auction.lot.slice(4))).padStart(4, '0')}`,
    },
    serverTime: toIso(now),
    nextChangeAt: nextChange === undefined ? undefined : toIso(nextChange),
  });
}

/** The reference, model and condition of every device. Never anything about the customer. */
export async function getLotDevices(
  lot: string,
): Promise<Result<LotDevice[], 'notFound' | 'notAllowed' | 'network'>> {
  await mockDelay();
  if (isOffline()) return fail('network');
  const database = await readDatabase();
  if (!findCurrentCompany(database)) return fail('notAllowed');
  const auction = findAuction(database, lot);
  return auction ? succeed(createDevices(auction.lot, auction.sample)) : fail('notFound');
}

/**
 * Accepts the price that the recycler saw. Only the first company wins. Sending it again, such as
 * after a lost answer, returns the same sale.
 */
export async function acceptPrice(
  lot: string,
  seenPrice: Pkr,
): Promise<Result<AcceptAnswer, AcceptError>> {
  const token = tokenStore.read();
  await mockDelay();
  if (isOffline()) return fail('network');
  return updateDatabase((database) => {
    const now = getServerTime();
    const company = findCurrentCompany(database, token);
    if (!company) return fail('notAllowed');
    const auction = findAuction(database, lot);
    if (!auction) return fail('notFound');
    if (auction.sale?.companyId === company.id) {
      return succeed({ status: 'won', price: auction.sale.price });
    }
    const phase = getPhase(auction, now);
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

/** Mock only. The sample always has a live auction, however long ago it was made. */
async function readWithLiveAuction(): Promise<Database> {
  if (!hasLiveAuction(await readDatabase(), getServerTime())) {
    await updateDatabase((database) => openNewAuctions(database, getServerTime()));
  }
  return readDatabase();
}

function findAuction({ auctions }: Database, lot: string): StoredAuction | undefined {
  return auctions.find((auction) => auction.lot === lot);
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

function toRow(auction: StoredAuction, companyId: string, now: number): AuctionRow {
  const { lot, sample, startingPrice, startsAt, closesAt, sale } = auction;
  const { category, weightKg, photo } = sampleLots[sample];
  const deviceCount = createDevices(lot, sample).length;
  const summary = { lot, category, weightKg, photo, deviceCount };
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
  return {
    ...summary,
    stage: 'closed',
    result: !sale ? 'notSold' : sale.companyId === companyId ? 'boughtByYou' : 'otherCompany',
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
    const invoice = database.invoices.find(({ lot }) => lot === auction.lot);
    const isLate = invoice?.status === 'due' && invoice.dueAt <= now;
    return {
      status: 'won',
      price: sale.price,
      endedAt,
      payment: {
        status: isLate ? 'overdue' : (invoice?.status ?? 'due'),
        payBy: toIso(invoice?.dueAt ?? sale.at),
        // The sample account of the designs.
        payTo: 'EcoValyze, Meezan Bank',
        iban: 'PK93 MEZN 0000 0012 3456 7890',
        reference: auction.lot,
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
    counts: {
      noDamage: list.filter(({ condition }) => condition === deviceConditions[0]).length,
      damaged: list.filter(({ condition }) => condition === deviceConditions[1]).length,
      notWorking: list.filter(({ condition }) => condition === deviceConditions[2]).length,
    },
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
