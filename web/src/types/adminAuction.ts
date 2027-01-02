// What an admin gets. Only the APIs for admins may send these, because they have the minimum price.
import type { AuctionPlan, PlanField } from '@/utils/auctionPlan';

import type { AdminError, LastAction } from './admin';
import type { PriceStep } from './auction';
import type { InvoiceStatus } from './invoice';
import type { DeviceCategory, IsoDateTime, Pkr } from './submission';

/** An auction that was stopped is unsold too. */
export type AdminAuctionStatus =
  | 'draft'
  | 'scheduled'
  | 'live'
  | 'sold'
  | 'unsold'
  | 'saleCancelled'
  | 'cancelled';
export const adminAuctionStatusLabels: Record<AdminAuctionStatus, string> = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  live: 'Live',
  sold: 'Sold',
  unsold: 'Unsold',
  saleCancelled: 'Sale cancelled',
  cancelled: 'Cancelled',
};

/** What the devices of a lot cost: what was paid, and what is still to pay. */
export type LotCost = { paid: Pkr; unpaid: Pkr };

type Lot = LotCost & {
  lot: string;
  category: DeviceCategory;
  deviceCount: number;
  weightKg: number;
};

export type AdminAuctionRow = {
  /** Such as "AUC-0012". A lot can be in the list more than once. */
  id: string;
  lot: string;
  category: DeviceCategory;
  deviceCount: number;
  paid: Pkr;
  startingPrice: Pkr;
  minimum: Pkr;
  status: AdminAuctionStatus;
  /** What it costs now, or what it was sold for. */
  price?: Pkr;
  /** Only while it is live. Missing at the last price. */
  nextPriceAt?: IsoDateTime;
  isAtMinimum: boolean;
  startsAt: IsoDateTime;
  /** When it was sold, stopped, cancelled or closed. */
  endedAt?: IsoDateTime;
  wasStopped: boolean;
  buyerName?: string;
};
export type AdminAuctionsSummary = { liveCount: number; scheduledCount: number };

/** A sealed lot that is in no other auction. */
export type LotForAuction = Lot;

export type AuctionFormData = {
  lots: LotForAuction[];
  /** The next days that can be chosen. */
  days: string[];
};

export type AdminAuction = Lot & {
  id: string;
  version: number;
  lastAction?: LastAction;
  status: AdminAuctionStatus;
  plan: AuctionPlan;
  days: string[];
  /** The seal of the lot is open, so a draft cannot be scheduled. */
  isSealOpen: boolean;
  /** Only once it started. */
  course?: {
    /** The current price, or the last one. */
    price: Pkr;
    next?: PriceStep;
    drops: number;
    possibleDrops: number;
    /** From the start until it closes, also those that are still to come. */
    steps: [PriceStep, ...PriceStep[]];
  };
  endedAt?: IsoDateTime;
  sale?: { companyName: string; price: Pkr; invoiceId: string; payment: InvoiceStatus };
  stopped?: { reason: string; by: string };
  cancelledBy?: string;
  /** Unsold, and the lot is sealed and in no other auction. */
  canAuctionAgain: boolean;
  history: RecordedAction[];
};

/** Who did what, and when. */
export type RecordedAction = { title: string; caption?: string; by: string; at: IsoDateTime };

export type AuctionInput = AuctionPlan & { lot: string };
export type SaveAuctionError =
  | AdminError
  | 'notFound'
  /** It started, or was cancelled. */
  | 'notEditable'
  | 'lotNotSealed'
  | 'lotInAuction';
export type InvalidPlan = {
  ok: false;
  error: 'invalid';
  fields: Partial<Record<PlanField, string>>;
};
/** A recycler accepted first, so nothing was stopped. */
export type SoldFirst = { ok: false; error: 'sold'; companyName: string; price: Pkr };
