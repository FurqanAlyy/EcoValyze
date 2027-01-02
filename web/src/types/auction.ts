// What a recycler gets. The minimum price of an auction is never part of it.
import type { InvoiceStatus } from './invoice';
import type { DeviceCategory, IsoDate, IsoDateTime, Pkr } from './submission';

export type AuctionStage = 'live' | 'upcoming' | 'closed';

export type LotPhoto = { src: string; alt: string };

type LotSummary = {
  /** Of the auction, such as "AUC-0012". A lot can be in another one later. */
  id: string;
  /** Such as "LOT-0012". */
  lot: string;
  category: DeviceCategory;
  deviceCount: number;
  weightKg: number;
};

/** The other company is never named. */
export type AuctionResult = 'boughtByYou' | 'saleCancelled' | 'otherCompany' | 'notSold';

export type AuctionRow = LotSummary & { photo: string } & (
    | { stage: 'live'; price: Pkr; nextPriceAt?: IsoDateTime; closesAt: IsoDateTime }
    | { stage: 'upcoming'; startingPrice: Pkr; startsAt: IsoDateTime }
    | { stage: 'closed'; result: AuctionResult; finalPrice?: Pkr; closedAt: IsoDateTime }
  );

/** With every answer about auctions, so a page never needs the clock of the computer. */
export type ServerMoment = {
  serverTime: IsoDateTime;
  /** The next start, price drop or closing. The page asks again then. */
  nextChangeAt?: IsoDateTime;
};

/** Why this company cannot accept a price on any lot. */
export type BuyerBlock = 'pending' | 'rejected' | 'approvalExpired' | 'paymentOverdue';

export type PriceStep = { price: Pkr; at: IsoDateTime };

export type LotPayment = {
  invoiceId: string;
  status: InvoiceStatus;
  payBy: IsoDateTime;
  payTo: string;
  iban: string;
  reference: string;
};

export type AuctionState =
  | { status: 'upcoming' }
  /** The steps end with the current price. Without `next` it does not drop again. */
  | { status: 'live'; price: Pkr; next?: PriceStep; steps: [PriceStep, ...PriceStep[]] }
  | { status: 'won'; price: Pkr; endedAt: IsoDateTime; payment: LotPayment }
  | { status: 'lost'; price: Pkr; endedAt: IsoDateTime; steps: [PriceStep, ...PriceStep[]] }
  /** For these two the last price is not sent, because it can be the minimum. */
  | { status: 'notSold'; endedAt: IsoDateTime }
  | { status: 'stopped'; endedAt: IsoDateTime; reason: string };

export const deviceConditions = ['noDamage', 'damaged', 'notWorking'] as const;
export type DeviceCondition = (typeof deviceConditions)[number];
export const deviceConditionLabels: Record<DeviceCondition, string> = {
  noDamage: 'Powers on, no damage',
  damaged: 'Powers on, damaged',
  notWorking: 'Does not power on',
};

export type AuctionDetails = LotSummary &
  ServerMoment & {
    startingPrice: Pkr;
    startsAt: IsoDateTime;
    closesAt: IsoDateTime;
    state: AuctionState;
    buyer: { companyName: string; blockedBy?: BuyerBlock };
    /** The most common models first, then "Other models". */
    contents: { model: string; counts: Record<DeviceCondition, number> }[];
    photos: LotPhoto[];
    custody: {
      collectedFrom: IsoDate;
      collectedTo: IsoDate;
      receivedAt: IsoDateTime;
      sealedAt: IsoDateTime;
      seal: string;
    };
  };

/** Nothing about the customer: no name, address or price paid. */
export type LotDevice = { reference: string; model: string; condition: DeviceCondition };
