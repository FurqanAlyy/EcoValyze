// Development only. Brings the auctions into every state, to try them by hand.
import {
  createLiveAuction,
  getPhase,
  getPrices,
  liveSamples,
  sellLot,
} from '@/api/mock/auctions';
import { getServerTime } from '@/api/mock/clock';
import { updateDatabase, type Database, type StoredAuction } from '@/api/mock/database';
import { getDay } from '@/api/mock/dates';
import { toDemoLot } from '@/api/mock/seedWarehouse';
import { findLot } from '@/api/mock/warehouse';
import type { Pkr } from '@/types/submission';

/** Margalla Recycling. It has no account, so for every recycler it is another company. */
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

/** LOT-0012 to LOT-0014 start as in the designs, and their sales are removed. */
export function restartLiveAuctions(): Promise<void> {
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

export function stopAuction(lot: string, reason: string): Promise<void> {
  return changeLive(lot, (auction, now) => {
    auction.stopped = { reason, at: now };
  });
}

export function letOtherCompanyWin(lot: string): Promise<void> {
  return updateDatabase((database) => {
    const now = getServerTime();
    const auction = database.auctions.find((item) => item.lot === lot);
    if (!auction || getPhase(auction, now) !== 'live') return;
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
  return updateDatabase(({ auctions }) => {
    const now = getServerTime();
    const auction = auctions.find((item) => item.lot === lot);
    if (auction && getPhase(auction, now) === 'live') change(auction, now);
  });
}
