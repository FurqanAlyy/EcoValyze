// Development only. What the card provider and the clock do, and what an admin will do with documents.
import { getServerTime } from '@/api/mock/clock';
import { updateDatabase, type Database, type StoredInvoice } from '@/api/mock/database';
import { getInvoiceStatus, toIso, touchInvoice } from '@/api/mock/payments';
import { isPayable } from '@/types/invoice';

export type DemoInvoice = ReturnType<typeof getDemoInvoices>[number];

/** Every invoice that something can still be done with. */
export function getDemoInvoices({ invoices }: Database) {
  const now = getServerTime();
  return invoices.flatMap((invoice) => {
    const status = getInvoiceStatus(invoice, now);
    const actions = {
      confirmCard: status === 'confirming',
      makeOverdue: isPayable(status) && status !== 'overdue',
    };
    if (!Object.values(actions).includes(true)) return [];
    const { id, lot, buyer, amount, dueAt } = invoice;
    return [{ id, lot, buyer: buyer.name, amount, dueAt: toIso(dueAt), status, actions }];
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
    if (payment?.status !== 'confirming') return;
    payment.confirmAt = now;
    touchInvoice(invoice);
  });
}

export function makeOverdue(invoiceId: string): Promise<void> {
  return changeInvoice(invoiceId, (invoice, now) => {
    if (!isPayable(getInvoiceStatus(invoice, now))) return;
    invoice.dueAt = Math.min(invoice.dueAt, now);
    invoice.firstDueAt = Math.min(invoice.firstDueAt, invoice.dueAt);
  });
}

function changeInvoice(
  invoiceId: string,
  change: (invoice: StoredInvoice, now: number) => void,
): Promise<void> {
  return updateDatabase(({ invoices }) => {
    const invoice = invoices.find(({ id }) => id === invoiceId);
    if (invoice) change(invoice, getServerTime());
  });
}
