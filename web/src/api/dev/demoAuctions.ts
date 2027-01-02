// Development only. Brings the auctions into every state, to try them by hand.
import {
  createLiveAuction,
  getPhase,
  liveSamples,
  sellLot,
} from '@/api/mock/auctions';
import { getServerTime } from '@/api/mock/clock';
import { updateDatabase, type Database, type StoredAuction } from '@/api/mock/database';
import { getDay } from '@/api/mock/dates';
import { toDemoLot } from '@/api/mock/seedWarehouse';
import { findLot } from '@/api/mock/warehouse';
import type { IsoDateTime, Pkr } from '@/types/submission';
import { getPrices } from '@/utils/auctionPlan';

/** Margalla Recycling. Nobody can log in for it, so for every recycler it is another company. */
const otherCompanyId = 'REC-0014';
const minute = 60 * 1000;

export type LiveAuction = { lot: string; price: Pkr; hasNextDrop: boolean };

export function getLiveAuctions({ auctions }: Database): LiveAuction[] {
  const now = getServerTime();
  return auctions
    .filter((auction) => getPhase(auction, now) === 'live')
    .map((auction) => {
      const { price, next } = getPrices(auction, now);
      return { lot: auction.lot, price, hasNextDrop: next !== undefined };
    });
}

export type ScheduledAuction = { id: string; lot: string; startsAt: IsoDateTime };

export function getScheduledAuctions({ auctions }: Database): ScheduledAuction[] {
  const now = getServerTime();
  return auctions
    .filter((auction) => getPhase(auction, now) === 'upcoming')
    .map(({ id, lot, startsAt }) => ({ id, lot, startsAt: new Date(startsAt).toISOString() }));
}

/** As if its time had come. It stays open for as long as it was planned. */
export function startScheduled(id: string): Promise<void> {
  return updateDatabase(({ auctions }) => {
    const now = getServerTime();
    const auction = auctions.find((item) => item.id === id);
    if (!auction || getPhase(auction, now) !== 'upcoming') return;
    auction.closesAt += now - auction.startsAt;
    auction.startsAt = now;
  });
}

/**
 * LOT-0012 to LOT-0014 start as in the designs. Everything that happened to them is removed: their
 * other auctions, sales, transfers and handovers. Only a tool for development may do that.
 */
export function startSampleAuctions(): Promise<void> {
  return updateDatabase((database) => {
    const names = liveSamples.map((_, index) => toDemoLot(12 + index));
    const isOther = ({ lot }: { lot: string }) => names.every((item) => item.lot !== lot);
    const start = getServerTime() - 32 * minute;
    names.forEach(({ lot, seal }) => {
      const stored = findLot(database, lot);
      // Also when it was opened or sealed again.
      if (stored) {
        stored.seals = stored.seals.slice(0, 1).map((item) => ({ ...item, number: seal, opened: undefined }));
      }
    });
    database.auctions = [
      ...liveSamples.map((sample, index) => createLiveAuction(sample, toDemoLot(12 + index), start)),
      ...database.auctions.filter(isOther),
    ];
    const removed = new Set(
      database.invoices.filter((invoice) => !isOther(invoice)).map(({ id }) => id),
    );
    const tags = new Set(
      database.devices.filter((device) => !isOther(device)).map(({ tag }) => tag),
    );
    database.transfers = database.transfers.filter(
      ({ invoiceId }) => !invoiceId || !removed.has(invoiceId),
    );
    database.custody = database.custody.filter(
      ({ tag, title }) => !(tags.has(tag) && title === 'Handed over to a recycler'),
    );
    database.invoices = database.invoices.filter(isOther);
    database.purchases = database.purchases.filter(isOther);
  });
}

/** Moves the whole auction back in time, so the next drop is now. */
export function jumpToNextDrop(lot: string): Promise<void> {
  return changeLive(lot, (auction, now) => {
    const { next } = getPrices(auction, now);
    if (!next) return;
    const jump = next.at - now;
    auction.startsAt -= jump;
    auction.closesAt -= jump;
  });
}

export function closeNow(lot: string): Promise<void> {
  return changeLive(lot, (auction, now) => {
    auction.closesAt = now;
  });
}

export function letOtherCompanyWin(lot: string): Promise<void> {
  return updateDatabase((database) => {
    const now = getServerTime();
    const auction = findLive(database, lot, now);
    if (!auction) return;
    sellLot(database, auction, otherCompanyId, getPrices(auction, now).price, now);
  });
}

export function setApprovalExpired(companyId: string, expired: boolean): Promise<void> {
  return updateDatabase(({ companies }) => {
    companies
      .find(({ id }) => id === companyId)
      ?.documents.filter(({ type }) => type === 'environmental')
      .forEach((document) => {
        document.expiresOn = getDay(new Date(getServerTime()), expired ? -1 : 365);
      });
  });
}

function changeLive(
  lot: string,
  change: (auction: StoredAuction, now: number) => void,
): Promise<void> {
  return updateDatabase((database) => {
    const now = getServerTime();
    const auction = findLive(database, lot, now);
    if (auction) change(auction, now);
  });
}

function findLive({ auctions }: Database, lot: string, now: number): StoredAuction | undefined {
  return auctions.find((item) => item.lot === lot && getPhase(item, now) === 'live');
}
