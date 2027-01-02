// Mock only. The rules for invoices, payments and handover, which the backend needs too.
import type { InvoiceStatus, PaymentDetails } from '@/types/invoice';
import type { HandoverStage } from '@/types/purchase';

import type { Database, StoredInvoice, StoredPayment, StoredPurchase } from './database';

/** The sample account of the designs. */
export const bankAccount = { name: 'EcoValyze, Meezan Bank', iban: 'PK93 MEZN 0000 0012 3456 7890' };

/** A card payment counts from the moment that the provider confirms it. */
export function isVerified(payment: StoredPayment, now: number): boolean {
  if (payment.status === 'verified') return true;
  return (
    payment.status === 'confirming' && payment.confirmAt !== undefined && payment.confirmAt <= now
  );
}

/** The state is never saved. It always follows from the payments, the deadline and the clock. */
export function getInvoiceStatus(invoice: StoredInvoice, now: number): InvoiceStatus {
  if (invoice.cancelledAt !== undefined) return 'cancelled';
  if (invoice.payments.some((payment) => isVerified(payment, now))) return 'paid';
  const last = invoice.payments.at(-1)?.status;
  if (last === 'checking') return 'verifying';
  if (last === 'confirming') return 'confirming';
  // A transfer that was sent in time is checked first, whatever the time is.
  if (now >= invoice.dueAt) return 'overdue';
  if (last === 'declined') return 'failed';
  return last === 'refused' ? 'refused' : 'due';
}

/** When the state changes by itself: at the provider's confirmation or at the deadline. */
export function getNextInvoiceChange(invoice: StoredInvoice, now: number): number | undefined {
  const status = getInvoiceStatus(invoice, now);
  const last = invoice.payments.at(-1);
  if (status === 'confirming' && last?.method === 'card') return last.confirmAt;
  const waits = status === 'due' || status === 'failed' || status === 'refused';
  return waits ? invoice.dueAt : undefined;
}

export function getHandover(
  { cancelledAt, payments }: StoredInvoice,
  { collected, disposal }: StoredPurchase,
  now: number,
): HandoverStage {
  if (cancelledAt !== undefined) return 'none';
  if (!payments.some((payment) => isVerified(payment, now))) return 'afterPayment';
  if (!collected) return 'ready';
  return disposal ? 'recycled' : 'collected';
}

/** The one that is being checked, was verified or did not work. */
export function toPaymentDetails(
  { payments }: StoredInvoice,
  now: number,
): PaymentDetails | undefined {
  const payment = payments.find((item) => isVerified(item, now)) ?? payments.at(-1);
  if (!payment) return undefined;
  const { method, status, startedAt, reason } = payment;
  if (status === 'open' || status === 'abandoned' || status === 'replaced') return undefined;
  const confirmedAt =
    method === 'card' && isVerified(payment, now) ? payment.confirmAt : undefined;
  const decidedAt = payment.decidedAt ?? confirmedAt;
  return {
    method,
    startedAt: toIso(startedAt),
    decidedAt: decidedAt === undefined ? undefined : toIso(decidedAt),
    reason,
    ...(method === 'bank' && {
      transferReference: payment.transferReference,
      receiptName: payment.receipt.name,
    }),
  };
}

/** Another company's invoice is the same as one that does not exist. */
export function findInvoice(
  { invoices }: Database,
  companyId: string | undefined,
  matches: (invoice: StoredInvoice) => boolean,
): StoredInvoice | undefined {
  return invoices.find((invoice) => invoice.companyId === companyId && matches(invoice));
}

/** Closes the provider pages that are still open, so a late payment there is not accepted. */
export function closeCardPages(invoice: StoredInvoice, now: number): void {
  invoice.payments.forEach((payment) => {
    if (payment.status !== 'open') return;
    payment.status = 'replaced';
    payment.decidedAt = now;
  });
}

export function toIso(time: number): string {
  return new Date(time).toISOString();
}
