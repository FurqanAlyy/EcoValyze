import type { ServerMoment } from './auction';
import type { HandoverStage } from './purchase';
import type { DeviceCategory, IsoDateTime, Pkr } from './submission';

export type PaymentMethod = 'card' | 'bank';
export const paymentMethodLabels: Record<PaymentMethod, string> = {
  card: 'Card',
  bank: 'Bank transfer',
};

/** The server works it out from the payments, the deadline and its own clock. */
export type InvoiceStatus =
  | 'due'
  | 'overdue'
  /** An admin checks the transfer. */
  | 'verifying'
  /** The card provider's page reported a payment, and the provider has not confirmed it yet. */
  | 'confirming'
  | 'paid'
  /** The card was declined. */
  | 'failed'
  /** The admin did not accept the transfer. */
  | 'refused'
  | 'cancelled';

/** As in the lists. An invoice says some of them in more words. */
export const invoiceStatusLabels: Record<InvoiceStatus, string> = {
  due: 'Payment due',
  overdue: 'Overdue',
  verifying: 'Awaiting verification',
  confirming: 'Awaiting confirmation',
  paid: 'Paid',
  failed: 'Failed',
  refused: 'Not accepted',
  cancelled: 'Sale cancelled',
};

/** In these states the company still has to pay, and nothing is being checked. */
export function isPayable(status: InvoiceStatus): boolean {
  return status === 'due' || status === 'overdue' || status === 'failed' || status === 'refused';
}

export type PaymentDetails = {
  method: PaymentMethod;
  startedAt: IsoDateTime;
  /** When it was verified, declined or refused. */
  decidedAt?: IsoDateTime;
  /** Only for a bank transfer. */
  transferReference?: string;
  receiptName?: string;
  /** Written by the card's bank or the admin. */
  reason?: string;
};

export type InvoiceDetails = ServerMoment & {
  /** Such as "INV-0012". */
  id: string;
  lot: string;
  category: DeviceCategory;
  deviceCount: number;
  weightKg: number;
  /** As it was when the lot was sold. */
  companyName: string;
  contactEmail: string;
  amount: Pkr;
  issuedAt: IsoDateTime;
  dueAt: IsoDateTime;
  /** Only when EcoValyze extended the deadline. */
  firstDueAt?: IsoDateTime;
  status: InvoiceStatus;
  handover: HandoverStage;
  cancelledAt?: IsoDateTime;
  account: { name: string; iban: string; reference: string };
  /** The last try. It changes with each new one. */
  lastAttemptId?: string;
  /** What is being checked, was verified or did not work. */
  payment?: PaymentDetails;
  /** The address of a provider page that is still open. */
  cardPage?: string;
  /** The user left the provider's page without paying. */
  cardWasCancelled: boolean;
};
