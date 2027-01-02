// Development only. What an admin will do with payments, lots and documents, under the same rules.
import { getDueTime } from '@/api/mock/auctions';
import { getServerTime } from '@/api/mock/clock';
import {
  updateDatabase,
  type Database,
  type StoredInvoice,
  type StoredPurchase,
} from '@/api/mock/database';
import { getDay } from '@/api/mock/dates';
import { closeCardPages, getHandover, getInvoiceStatus, toIso } from '@/api/mock/payments';
import type { DocumentType } from '@/types/company';
import { isPayable } from '@/types/invoice';

export type DemoInvoice = ReturnType<typeof getDemoInvoices>[number];

/** Every invoice that something can still be done with. */
export function getDemoInvoices({ invoices, purchases }: Database) {
  const now = getServerTime();
  return invoices.flatMap((invoice) => {
    const purchase = purchases.find(({ lot }) => lot === invoice.lot);
    if (!purchase) return [];
    const status = getInvoiceStatus(invoice, now);
    const actions = {
      decideTransfer: status === 'verifying',
      confirmCard: status === 'confirming',
      release: getHandover(invoice, purchase, now) === 'ready',
      makeOverdue: isPayable(status) && status !== 'overdue',
      extend: isPayable(status),
      cancel: status === 'overdue',
    };
    if (!Object.values(actions).includes(true)) return [];
    const { id, lot, buyer, amount, dueAt } = invoice;
    return [{ id, lot, buyer: buyer.name, amount, dueAt: toIso(dueAt), status, actions }];
  });
}

/** With a reason, the transfer is not accepted. */
export function decideTransfer(invoiceId: string, reason?: string): Promise<void> {
  return changeInvoice(invoiceId, (invoice, now) => {
    const payment = invoice.payments.at(-1);
    if (getInvoiceStatus(invoice, now) !== 'verifying' || payment?.method !== 'bank') return;
    payment.status = reason ? 'refused' : 'verified';
    payment.decidedAt = now;
    payment.reason = reason;
  });
}

export function setHoldsCardConfirmations(holds: boolean): Promise<void> {
  return updateDatabase((database) => {
    database.holdsCardConfirmations = holds;
  });
}

/** What the card provider tells the server. */
export function confirmCard(invoiceId: string): Promise<void> {
  return changeInvoice(invoiceId, (invoice, now) => {
    const payment = invoice.payments.at(-1);
    if (payment?.status === 'confirming') payment.confirmAt = now;
  });
}

/** Only after the payment is verified. */
export function releaseLot(invoiceId: string): Promise<void> {
  return changeInvoice(invoiceId, (invoice, now, purchase) => {
    if (getHandover(invoice, purchase, now) !== 'ready') return;
    purchase.collected = { at: now, by: 'Junaid Akhtar', vehicle: 'LEB-4827' };
  });
}

export function makeOverdue(invoiceId: string): Promise<void> {
  return changeInvoice(invoiceId, (invoice, now) => {
    if (!isPayable(getInvoiceStatus(invoice, now))) return;
    invoice.dueAt = Math.min(invoice.dueAt, now);
    invoice.firstDueAt = Math.min(invoice.firstDueAt, invoice.dueAt);
  });
}

/** Two days more, until 5 pm. */
export function extendDeadline(invoiceId: string): Promise<void> {
  return changeInvoice(invoiceId, (invoice, now) => {
    if (!isPayable(getInvoiceStatus(invoice, now))) return;
    invoice.dueAt = getDueTime(Math.max(now, invoice.dueAt));
  });
}

/** Only when the payment is overdue, and never while one is being checked. */
export function cancelSale(invoiceId: string): Promise<void> {
  return changeInvoice(invoiceId, (invoice, now) => {
    if (getInvoiceStatus(invoice, now) !== 'overdue') return;
    closeCardPages(invoice, now);
    invoice.cancelledAt = now;
  });
}

/** With a reason, the newer document is refused and the current one stays. */
export function decideReplacement(
  companyId: string,
  type: DocumentType,
  reason?: string,
): Promise<void> {
  return updateDatabase(({ companies }) => {
    const company = companies.find(({ id }) => id === companyId);
    const index = company?.documents.findIndex((document) => document.type === type) ?? -1;
    const replacement = company?.documents[index]?.replacement;
    if (!company || replacement?.status !== 'inReview') return;
    if (reason) {
      replacement.status = 'rejected';
      replacement.reason = reason;
      return;
    }
    const { file, uploadedAt, changes } = replacement;
    const expiresOn = type === 'environmental' ? getDay(new Date(getServerTime()), 365) : undefined;
    company.documents[index] = { type, file, uploadedAt, status: 'approved', expiresOn };
    company.name = changes.companyName ?? company.name;
    company.registrationNumber = changes.registrationNumber ?? company.registrationNumber;
    company.ntn = changes.ntn ?? company.ntn;
  });
}

function changeInvoice(
  invoiceId: string,
  change: (invoice: StoredInvoice, now: number, purchase: StoredPurchase) => void,
): Promise<void> {
  return updateDatabase(({ invoices, purchases }) => {
    const invoice = invoices.find(({ id }) => id === invoiceId);
    const purchase = purchases.find(({ lot }) => lot === invoice?.lot);
    if (invoice && purchase) change(invoice, getServerTime(), purchase);
  });
}
