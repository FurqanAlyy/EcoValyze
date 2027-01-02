// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { AdminError } from '@/types/admin';
import type { ServerMoment } from '@/types/auction';
import type { InvoiceStatus } from '@/types/invoice';
import type { Overview, PaymentSummary } from '@/types/overview';
import type { Result } from '@/types/result';
import { toIsoDate } from '@/utils/pakistanTime';

import { readAsAdmin } from './mock/admin';
import { getNextChange, getPhase, getPrices } from './mock/auctions';
import type { Database } from './mock/database';
import { createDevices, sampleLots } from './mock/lots';
import { getInvoiceStatus, getNextInvoiceChange, toIso } from './mock/payments';
import { findPickups, windowOrder } from './mock/pickupDay';
import { succeed } from './mock/server';
import { settings } from './mock/settings';
import {
  findPayouts,
  findReviews,
  getAgreedPrice,
  getDeviceName,
  getVerifiedAt,
  isCollected,
  toTime,
} from './mock/submissions';

const shownPickups = 6;

/** Only for admins. Every number is counted from the data at this moment. */
export function getOverview(): Promise<Result<Overview & ServerMoment, AdminError>> {
  return readAsAdmin(({ database, now }) => {
    const { auctions, companies, invoices, stock } = database;
    const today = toIsoDate(new Date(now));
    const reviews = findReviews(database);
    const payouts = findPayouts(database);
    const pending = companies
      .filter(({ status }) => status === 'pending')
      .sort((a, b) => toTime(a.submittedAt) - toTime(b.submittedAt));
    const pickups = findPickups(database, today);
    const changes = [
      ...auctions.map((auction) => getNextChange(auction, now)),
      ...invoices.map((invoice) => getNextInvoiceChange(invoice, now)),
    ].filter((at) => at !== undefined);
    return succeed({
      reviews: {
        count: reviews.length,
        oldest: reviews[0] && { reference: reviews[0].reference, at: reviews[0].createdAt },
      },
      recyclers: {
        count: pending.length,
        name: pending[0]?.name,
        at: pending[0]?.submittedAt,
      },
      payouts: {
        count: payouts.length,
        amount: payouts.reduce((sum, item) => sum + (getAgreedPrice(item) ?? 0), 0),
        days: [...new Set(payouts.map((item) => toIsoDate(new Date(getVerifiedAt(item)))))],
      },
      transfers: summarize(database, 'verifying', now),
      overdue: summarize(database, 'overdue', now),
      pickups: {
        total: pickups.length,
        collected: pickups.filter(({ status }) => isCollected(status)).length,
        rows: pickups
          .sort(
            (a, b) =>
              windowOrder.indexOf(a.pickup.timeWindow) - windowOrder.indexOf(b.pickup.timeWindow),
          )
          .slice(0, shownPickups)
          .map((item) => ({
            reference: item.reference,
            timeWindow: item.pickup.timeWindow,
            area: item.pickup.area,
            locationMissing: !item.pickup.location,
            deviceName: getDeviceName(item),
            customerName: item.customer.name,
            status: item.status,
          })),
      },
      auction: findAuction(database, now),
      warehouse: {
        smartphones: stock.filter(({ category }) => category === 'smartphone').length,
        lotSize: settings.smartphonesPerLot,
      },
      today,
      serverTime: toIso(now),
      nextChangeAt: changes.length > 0 ? toIso(Math.min(...changes)) : undefined,
    });
  });
}

function summarize(
  { invoices }: Database,
  wanted: InvoiceStatus,
  now: number,
): PaymentSummary {
  const found = invoices.filter((invoice) => getInvoiceStatus(invoice, now) === wanted);
  const [only] = found.length === 1 ? found : [];
  return {
    count: found.length,
    amount: found.reduce((sum, { amount }) => sum + amount, 0),
    companyName: only?.buyer.name,
    lot: only?.lot,
  };
}

/** The live one that closes first, otherwise the next one that starts. */
function findAuction({ auctions }: Database, now: number): Overview['auction'] {
  const live = auctions
    .filter((auction) => getPhase(auction, now) === 'live')
    .sort((a, b) => a.closesAt - b.closesAt);
  const upcoming = auctions
    .filter((auction) => getPhase(auction, now) === 'upcoming')
    .sort((a, b) => a.startsAt - b.startsAt);
  const auction = live[0] ?? upcoming[0];
  if (!auction) return undefined;
  const lot = {
    lot: auction.lot,
    deviceCount: createDevices(auction.lot, auction.sample).length,
    category: sampleLots[auction.sample].category,
  };
  if (live.length === 0) {
    return {
      ...lot,
      stage: 'next',
      price: auction.startingPrice,
      startsAt: toIso(auction.startsAt),
    };
  }
  const { price, next } = getPrices(auction, now);
  return {
    ...lot,
    stage: 'live',
    liveCount: live.length,
    price,
    next: next && { price: next.price, at: toIso(next.at) },
    closesAt: toIso(auction.closesAt),
  };
}
