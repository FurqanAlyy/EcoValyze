import type { AdminError, LastAction } from './admin';
import type { DeviceCondition } from './auction';
import type { DeviceCategory, IsoDateTime, Pkr } from './submission';

export type LotStage =
  | 'open'
  /** Full, or open for long enough. It takes no more devices. */
  | 'ready'
  /** Weighed and sealed, and not in an auction. */
  | 'sealed'
  | 'scheduled'
  | 'live'
  | 'sold'
  | 'handedOver';
export const lotStageLabels: Record<LotStage, string> = {
  open: 'Open',
  ready: 'Ready to weigh and seal',
  sealed: 'Ready for auction',
  scheduled: 'Auction scheduled',
  live: 'Auction live',
  sold: 'Sold',
  handedOver: 'Handed over',
};

export type LotRow = {
  lot: string;
  category: DeviceCategory;
  stage: LotStage;
  deviceCount: number;
  /** Full days since it opened, until it was sealed. */
  days: number;
  /** When it is ready if it does not fill up before. */
  readyAt: IsoDateTime;
  /** The measured weight after sealing, otherwise the sum of the devices. */
  weightGrams: number;
  /** Only what was really paid. */
  paid: Pkr;
  unpaid: { count: number; amount: Pkr };
  /** The draft, scheduled or live auction of this lot. */
  auctionId?: string;
};

export type LotRules = { lotSize: number; lotDays: number };
export type LotsList = LotRules & { ready: LotRow[]; sealed: LotRow[]; open: LotRow[] };

export type LotSeal = {
  number: string;
  by: string;
  at: IsoDateTime;
  weightGrams: number;
  /** The sum of the devices at that moment. */
  expectedGrams: number;
  photoNames: string[];
  note?: string;
  opened?: { by: string; at: IsoDateTime; reason: string; photoName?: string };
};

export type LotRecord = LotRow &
  LotRules & {
    version: number;
    lastAction?: LastAction;
    openedAt: IsoDateTime;
    /** The average of the devices that were paid. Missing while there are none. */
    average?: Pkr;
    conditions: Record<DeviceCondition, number>;
    /** The newest last. The lot is sealed when that one was not opened. */
    seals: LotSeal[];
    /** A larger difference in weight needs a note. */
    maxDifferencePercent: number;
  };

export type LotDeviceRow = {
  tag: string;
  deviceName: string;
  condition: DeviceCondition;
  receivedAt: IsoDateTime;
  weightGrams: number;
  price: Pkr;
  isPaid: boolean;
};

export type SealInput = {
  version: number;
  weightGrams: number;
  sealNumber: string;
  uploadIds: string[];
  note?: string;
};
export type SealError =
  | AdminError
  | 'notFound'
  | 'notReady'
  | 'weightInvalid'
  | 'sealMissing'
  | 'photoMissing'
  | 'noteMissing';
export type UsedSeal = { ok: false; error: 'sealUsed'; lot: string };
