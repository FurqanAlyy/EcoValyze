import type { LastAction } from './admin';
import type { IsoDateTime, Pkr } from './submission';

/** In the list. It never has an IBAN. */
export type PayoutRow = {
  reference: string;
  customerName: string;
  deviceName: string;
  bankName: string;
  last4: string;
  amount: Pkr;
  verifiedAt: IsoDateTime;
  /** Today in Pakistan, by the clock of the server. */
  isVerifiedToday: boolean;
  /** Only when it is paid. */
  paid?: { at: IsoDateTime; transferReference: string; by: string };
};

export type PayoutsSummary = { readyCount: number; readyAmount: Pkr };

export type PayoutRecord = PayoutRow & {
  version: number;
  /** Changes when the customer saves another account. */
  accountVersion: number;
  lastAction?: LastAction;
  accountTitle: string;
  /** Only when the customer changed the account a short time ago. */
  accountChangedAt?: IsoDateTime;
  /** The customer approved a new price at pickup. */
  isRevised: boolean;
};

export type UsedReference = {
  ok: false;
  error: 'referenceUsed';
  usedFor: { reference: string; customerName: string; at: IsoDateTime };
};
