// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// Only for admins. These answers have the minimum price, so nothing here may be used for recyclers.
import type { AdminError, Handled } from '@/types/admin';
import type {
  AdminAuction,
  AdminAuctionRow,
  AdminAuctionsSummary,
  AdminAuctionStatus,
  AuctionFormData,
  AuctionInput,
  InvalidPlan,
  LotForAuction,
  SaveAuctionError,
  SoldFirst,
} from '@/types/adminAuction';
import type { PriceStep, ServerMoment } from '@/types/auction';
import type { ListPage, ListQuery } from '@/types/list';
import type { Result } from '@/types/result';
import { checkPlan, countDrops, getPrices, getWholeCourse } from '@/utils/auctionPlan';
import { formatPkr } from '@/utils/formatPkr';
import { formatMoment } from '@/utils/moments';

import { changeAsAdmin, readAsAdmin, toHandled, toLastAction } from './mock/admin';
import { findActiveAuction, getNextChange, getNextId, getPhase } from './mock/auctions';
import type {
  AdminStamp,
  Database,
  StoredAuction,
  StoredInvoice,
  StoredLot,
} from './mock/database';
import { getDay } from './mock/dates';
import { getHistory } from './mock/history';
import { getInvoiceStatus, toIso } from './mock/payments';
import { queryList } from './mock/queryList';
import { fail, succeed } from './mock/server';
import { settings } from './mock/settings';
import { logAction } from './mock/submissions';
import {
  findDevices,
  findLot,
  getAuctionedLot,
  getLotStage,
  getPayment,
  getSeal,
} from './mock/warehouse';

export function getAdminAuctions(
  query: ListQuery,
): Promise<Result<ListPage<AdminAuctionRow> & AdminAuctionsSummary & ServerMoment, AdminError>> {
  return readAsAdmin(({ database, now }) => {
    const rows = database.auctions
      .map((auction) => toRow(database, auction, now))
      .sort((a, b) => getOrder(a) - getOrder(b) || a.lot.localeCompare(b.lot));
    const is =
      (...statuses: AdminAuctionStatus[]) =>
      ({ status }: AdminAuctionRow) =>
        statuses.includes(status);
    return succeed({
      ...queryList(rows, query, {
        searchIn: ({ lot }) => [lot],
        tabs: {
          all: () => true,
          draft: is('draft'),
          scheduled: is('scheduled'),
          live: is('live'),
          sold: is('sold'),
          unsold: is('unsold', 'saleCancelled'),
        },
      }),
      liveCount: rows.filter(is('live')).length,
      scheduledCount: rows.filter(is('scheduled')).length,
      ...getMoment(database.auctions, now),
    });
  });
}

/** What a new auction can be made of. */
export function getAuctionForm(): Promise<Result<AuctionFormData & ServerMoment, AdminError>> {
  return readAsAdmin(({ database, now }) => {
    const lots = database.lots
      .filter((lot) => canAuction(database, lot, now))
      .sort((a, b) => b.lot.localeCompare(a.lot))
      .map((lot) => toLot(database, lot.lot, getSeal(lot)?.number ?? ''));
    return succeed({ lots, days: getDays(now), ...getMoment(database.auctions, now) });
  });
}

export function getAdminAuction(
  id: string,
): Promise<Result<AdminAuction & ServerMoment, AdminError | 'notFound'>> {
  return readAsAdmin(({ database, stamp, now }) => {
    const auction = database.auctions.find((item) => item.id === id);
    if (!auction) return fail('notFound');
    const { lot, startsAt, closesAt, startingPrice, drop, interval, minimum, stopped } = auction;
    const plan = { startsAt, closesAt, startingPrice, drop, interval, minimum };
    const invoice = findInvoice(database, auction);
    const stored = findLot(database, lot);
    const endedAt = getEnd(auction, now);
    const hasStarted = !auction.isDraft && !auction.cancelled && now >= startsAt;
    const phase = getPhase(auction, now);
    const { price, next, steps } = getPrices(plan, endedAt ?? now);
    return succeed({
      ...toLot(database, lot, auction.seal),
      id,
      version: auction.version,
      lastAction: toLastAction(auction, stamp),
      status: getStatus(database, auction, now),
      plan,
      days: getDays(now),
      isSealOpen: !(stored && getSeal(stored)),
      course: hasStarted
        ? {
            price,
            next: phase === 'live' && next ? toStep(next) : undefined,
            drops: steps.length - 1,
            possibleDrops: countDrops(plan),
            steps: toSteps(getWholeCourse(plan).steps),
          }
        : undefined,
      endedAt: endedAt === undefined ? undefined : toIso(endedAt),
      sale: invoice && {
        companyName: invoice.buyer.name,
        price: invoice.amount,
        invoiceId: invoice.id,
        payment: getInvoiceStatus(invoice, now),
      },
      stopped: stopped && { reason: stopped.reason, by: stopped.by },
      cancelledBy: auction.cancelled?.adminName,
      canAuctionAgain: endedAt !== undefined && stored !== undefined && canAuction(database, stored, now),
      history: getHistory(database, id),
      ...getMoment([auction], now),
    });
  });
}

type SaveOptions = {
  /** Missing for a new auction. */
  existing?: { id: string; version: number };
  /** Otherwise it is saved as a draft. */
  schedule: boolean;
};

/**
 * Saves a draft, or schedules it so that recyclers see it. Every rule is checked again here, with
 * the time of the server. The backend needs a unique index, so a lot has one active auction.
 */
export function saveAuction(
  { lot: name, ...plan }: AuctionInput,
  { existing, schedule }: SaveOptions,
): Promise<Result<{ id: string }, SaveAuctionError> | InvalidPlan | Handled> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const auction = existing && database.auctions.find(({ id }) => id === existing.id);
    if (existing) {
      if (!auction) return fail('notFound');
      // First, because this also changes by itself at the start.
      if (!isEditable(auction, now)) {
        return auction.cancelled ? toHandled(auction) : fail('notEditable');
      }
      if (auction.version !== existing.version) return toHandled(auction);
    }
    const lot = findLot(database, auction?.lot ?? name);
    if (!lot) return fail('notFound');
    const active = findActiveAuction(database, lot.lot, now);
    if (active && active !== auction) return fail('lotInAuction');
    const seal = getSeal(lot);
    const isFree = auction ? true : getLotStage(database, lot, now) === 'sealed';
    if (!seal || !isFree) return fail('lotNotSealed');
    const fields = checkPlan(plan, now);
    if (Object.keys(fields).length > 0) return { ok: false, error: 'invalid', fields } as const;

    const { startsAt, closesAt, startingPrice, drop, interval, minimum } = plan;
    const isNew = !auction;
    const saved: StoredAuction = auction ?? {
      id: getNextId('AUC', lot.lot, database.auctions),
      version: 0,
      lot: lot.lot,
      seal: seal.number,
      ...plan,
    };
    const wasDraft = isNew || saved.isDraft === true;
    Object.assign(saved, { startsAt, closesAt, startingPrice, drop, interval, minimum });
    // It can be another one, when the lot was opened and sealed again while this was a draft.
    saved.seal = seal.number;
    // A scheduled auction stays scheduled: recyclers have seen it.
    saved.isDraft = wasDraft && !schedule;
    touch(saved, stamp);
    if (isNew) database.auctions.push(saved);
    logAction(
      database,
      saved.id,
      stamp,
      saved.isDraft ? (isNew ? 'Draft saved' : 'Draft changed') : wasDraft ? 'Scheduled' : 'Changed',
      `${formatMoment(toIso(startsAt))}, ${formatPkr(startingPrice)} to ${formatPkr(minimum)}`,
    );
    return succeed({ id: saved.id });
  });
}

/** Only before it starts. The record stays, and recyclers do not see it any more. */
export function cancelAuction(
  id: string,
  { version }: { version: number },
): Promise<Result<undefined, AdminError | 'notFound' | 'notEditable'> | Handled> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const auction = database.auctions.find((item) => item.id === id);
    if (!auction) return fail('notFound');
    if (auction.cancelled) return toHandled(auction);
    if (!isEditable(auction, now)) return fail('notEditable');
    if (auction.version !== version) return toHandled(auction);
    auction.cancelled = stamp;
    touch(auction, stamp);
    logAction(database, id, stamp, 'Auction cancelled');
    return succeed(undefined);
  });
}

/**
 * Only while it is live. `acceptPrice` checks and changes the same record, so only one of the two
 * can succeed. The backend needs the same as there: one atomic update that only matches an auction
 * that is live, not stopped and without a sale.
 */
export function stopAuction(
  id: string,
  { reason }: { reason: string },
): Promise<
  | Result<undefined, AdminError | 'notFound' | 'reasonMissing' | 'notStarted' | 'closed'>
  | Handled
  | SoldFirst
> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const auction = database.auctions.find((item) => item.id === id);
    if (!auction) return fail('notFound');
    const phase = getPhase(auction, now);
    if (phase === 'sold') {
      const invoice = findInvoice(database, auction);
      return {
        ok: false,
        error: 'sold',
        companyName: invoice?.buyer.name ?? '',
        price: auction.sale?.price ?? 0,
      } as const;
    }
    if (phase === 'stopped') return toHandled(auction);
    if (phase === 'notSold') return fail('closed');
    if (phase !== 'live') return fail('notStarted');
    const written = reason.trim();
    if (written.length < settings.reasonLength) return fail('reasonMissing');
    auction.stopped = { reason: written, at: now, by: stamp.adminName };
    touch(auction, stamp);
    logAction(database, id, stamp, 'Auction stopped', written);
    return succeed(undefined);
  });
}

function touch(auction: StoredAuction, stamp: AdminStamp): void {
  auction.version += 1;
  auction.lastAction = stamp;
}

function isEditable(auction: StoredAuction, now: number): boolean {
  const phase = getPhase(auction, now);
  return phase === 'draft' || phase === 'upcoming';
}

/** Sealed, not sold, and in no other auction. */
function canAuction(database: Database, lot: StoredLot, now: number): boolean {
  return getLotStage(database, lot, now) === 'sealed' && !findActiveAuction(database, lot.lot, now);
}

/** As in the design: the next six days without Sunday, from tomorrow. */
function getDays(now: number): string[] {
  const days = [1, 2, 3, 4, 5, 6, 7].map((offset) => getDay(new Date(now), offset));
  return days.filter((day) => new Date(day).getUTCDay() !== 0);
}

function getStatus(database: Database, auction: StoredAuction, now: number): AdminAuctionStatus {
  const phase = getPhase(auction, now);
  if (phase === 'sold') {
    const isCancelled = findInvoice(database, auction)?.cancelledAt !== undefined;
    return isCancelled ? 'saleCancelled' : 'sold';
  }
  if (phase === 'upcoming') return 'scheduled';
  return phase === 'stopped' || phase === 'notSold' ? 'unsold' : phase;
}

/** When it ended, if it did. */
function getEnd({ sale, stopped, closesAt, ...auction }: StoredAuction, now: number) {
  if (auction.cancelled || auction.isDraft) return undefined;
  return sale?.at ?? stopped?.at ?? (now >= closesAt ? closesAt : undefined);
}

function findInvoice({ invoices }: Database, { id }: StoredAuction): StoredInvoice | undefined {
  return invoices.find(({ auctionId }) => auctionId === id);
}

function toLot(database: Database, lot: string, seal: string): LotForAuction {
  const { category, weightKg, devices } = getAuctionedLot(database, { lot, seal });
  return { lot, category, weightKg, deviceCount: devices.length, ...getCost(database, lot) };
}

function getCost(database: Database, lot: string) {
  const payments = findDevices(database, lot).map((device) => getPayment(database, device));
  const sum = (wanted: boolean) =>
    payments.reduce((total, { price, isPaid }) => total + (isPaid === wanted ? price : 0), 0);
  return { paid: sum(true), unpaid: sum(false) };
}

function toRow(database: Database, auction: StoredAuction, now: number): AdminAuctionRow {
  const { id, lot, startingPrice, minimum, startsAt, sale, stopped, cancelled } = auction;
  const { category, deviceCount, paid } = toLot(database, lot, auction.seal);
  const status = getStatus(database, auction, now);
  const { price, next } = getPrices(auction, now);
  const isLive = status === 'live';
  const endedAt = getEnd(auction, now);
  return {
    id,
    lot,
    category,
    deviceCount,
    paid,
    startingPrice,
    minimum,
    status,
    price: isLive ? price : sale?.price,
    nextPriceAt: isLive && next ? toIso(next.at) : undefined,
    isAtMinimum: isLive && price === minimum,
    startsAt: toIso(startsAt),
    endedAt: cancelled?.at ?? (endedAt === undefined ? undefined : toIso(endedAt)),
    wasStopped: stopped !== undefined,
    buyerName: sale && findInvoice(database, auction)?.buyer.name,
  };
}

const order: AdminAuctionStatus[] = ['draft', 'live', 'scheduled'];

/** As in the design: drafts, live ones, the next to start, then the last one that ended. */
function getOrder({ status, startsAt, endedAt }: AdminAuctionRow): number {
  const group = order.indexOf(status);
  const time = (at: string) => new Date(at).getTime() / 1e14;
  if (group === -1) return order.length + 1 - time(endedAt ?? startsAt);
  return group + (status === 'scheduled' ? time(startsAt) : 0);
}

function toStep({ price, at }: { price: number; at: number }): PriceStep {
  return { price, at: toIso(at) };
}

function toSteps(steps: readonly { price: number; at: number }[]): [PriceStep, ...PriceStep[]] {
  const [first = { price: 0, at: 0 }, ...later] = steps;
  return [toStep(first), ...later.map(toStep)];
}

function getMoment(auctions: readonly StoredAuction[], now: number): ServerMoment {
  const changes = auctions.flatMap((auction) => getNextChange(auction, now) ?? []);
  return {
    serverTime: toIso(now),
    nextChangeAt: changes.length > 0 ? toIso(Math.min(...changes)) : undefined,
  };
}
