import type { AdminError, LastAction } from './admin';
import type { RecordedAction } from './adminAuction';
import type { InvoiceStatus, PaymentMethod } from './invoice';
import type { DeviceCategory, IsoDate, IsoDateTime, Pkr } from './submission';

/** Whether the lot can leave. Everything before `ready` says why not. */
export type ReleaseState =
  | 'overdue'
  | 'notPaid'
  | 'notVerified'
  | 'sealBroken'
  | 'ready'
  | 'collected'
  | 'cancelled';
export const releaseLabels: Record<ReleaseState, string> = {
  overdue: 'Locked, overdue',
  notPaid: 'Locked, not paid',
  notVerified: 'Locked, not verified',
  sealBroken: 'Locked, seal broken',
  ready: 'Ready to release',
  collected: 'Collected',
  cancelled: 'Back in bulk lots',
};

export type TransferFields = {
  amount: Pkr;
  sender: string;
  reference: string;
  /** The transaction number of the bank. */
  bankNumber: string;
  receivedOn: IsoDate;
};

/** What an admin wrote down from the bank statement. */
export type BankTransfer = TransferFields & {
  /** Such as "BT-0001". */
  id: string;
  version: number;
  needsRefund: boolean;
};

export type PaymentRow = {
  kind: 'invoice';
  id: string;
  lot: string;
  companyName: string;
  amount: Pkr;
  status: InvoiceStatus;
  release: ReleaseState;
  soldAt: IsoDateTime;
};
export type TransferRow = BankTransfer & { kind: 'transfer' };
export type PaymentsRow = PaymentRow | TransferRow;
export type PaymentsSummary = {
  overdueCount: number;
  verifyCount: number;
  readyCount: number;
  refundCount: number;
};

export type PaymentRecord = {
  kind: 'invoice';
  /** Such as "INV-0012". */
  id: string;
  version: number;
  lastAction?: LastAction;
  lot: string;
  reference: string;
  companyName: string;
  category: DeviceCategory;
  deviceCount: number;
  weightKg: number;
  amount: Pkr;
  status: InvoiceStatus;
  dueAt: IsoDateTime;
  /** What the company sent and an admin has to check. */
  sent?: { transferReference: string; receiptName?: string; at: IsoDateTime };
  refused?: { reason: string; by?: string; at: IsoDateTime };
  /** Only the card provider confirms or declines it. */
  card?: { startedAt: IsoDateTime; reason?: string };
  paid?: {
    method: PaymentMethod;
    at: IsoDateTime;
    by?: string;
    transfer?: BankTransfer;
    note?: string;
  };
  cancelled?: { by?: string; at: IsoDateTime };
  /** Transfers that belong to no invoice yet. Those for this one come first. */
  transfers: BankTransfer[];
  /** One of them is for this invoice, so the sale cannot be cancelled before someone checks it. */
  hasWaitingTransfer: boolean;
  /** Only for a cancelled sale: money that came anyway. */
  lateTransfers: BankTransfer[];
  /** The new deadlines that can be chosen. */
  deadlines: IsoDateTime[];
  release: ReleaseState;
  seal?: string;
  brokenSeal?: { number: string; note: string; photoName?: string; by: string; at: IsoDateTime };
  /** For weighing it again. */
  expectedGrams: number;
  maxDifferencePercent: number;
  /** The days on which it can have left, today first. */
  releaseDays: IsoDate[];
  collected?: {
    by: string;
    vehicle: string;
    at: IsoDateTime;
    seal: string;
    signature?: string;
    recordedBy: string;
    recordedAt: IsoDateTime;
  };
  /** After a cancelled sale, when the lot is sealed and in no other auction. */
  canAuctionAgain: boolean;
  history: RecordedAction[];
};

export type TransferRecord = BankTransfer & {
  kind: 'transfer';
  lastAction?: LastAction;
  recorded: { by: string; at: IsoDateTime };
  /** The invoice that it paid. */
  matched?: { invoiceId: string; lot: string; companyName: string };
  refund?: { reason: string; by: string; at: IsoDateTime };
  /** The cancelled sale that it was sent for. */
  cancelledSale?: { invoiceId: string; lot: string };
  /** Invoices that are not paid and have the same reference or amount. */
  suggestions: { invoiceId: string; lot: string; companyName: string; amount: Pkr }[];
  corrections: { by: string; at: IsoDateTime; before: TransferFields }[];
  today: IsoDate;
};

export type InvalidFields<Field extends string> = {
  ok: false;
  error: 'invalid';
  fields: Partial<Record<Field, string>>;
};
export type UsedNumber = { ok: false; error: 'numberUsed'; id: string; lot?: string; receivedOn: IsoDate };

export type VerifyError =
  | AdminError
  | 'notFound'
  /** Paid by card, cancelled, or the card provider is still checking a payment. */
  | 'notPayable'
  | 'transferNotWaiting'
  | 'amountDiffers'
  | 'noteMissing';
/** That transfer already paid another invoice. */
export type UsedTransfer = { ok: false; error: 'transferUsed'; lot: string; by?: string };

export type ReleaseInput = {
  version: number;
  collectedBy: string;
  vehicle: string;
  date: IsoDate;
  isSealIntact: boolean;
  signature: string;
};
export type ReleaseField = 'collectedBy' | 'vehicle' | 'date' | 'isSealIntact' | 'signature';
