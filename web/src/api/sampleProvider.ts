// Mock only. Stands in for the page of a real card provider. It asks for no card details, and the
// real provider will have its own page and its own server.
import { getInvoiceAddress } from '@/auth/access';
import type { Result } from '@/types/result';
import type { Pkr } from '@/types/submission';

import { getServerTime } from './mock/clock';
import { readDatabase, updateDatabase, type Database } from './mock/database';
import { getInvoiceStatus, touchInvoice } from './mock/payments';
import { fail, isOffline, mockDelay, succeed } from './mock/server';

export type CheckoutOutcome = 'success' | 'declined' | 'cancelled';
export type Checkout = { amount: Pkr; reference: string; isOpen: boolean; returnAddress: string };

/** The provider tells the server about the payment this much later. */
const confirmationDelay = 4000;

export async function getCheckout(
  sessionId: string,
): Promise<Result<Checkout, 'notFound' | 'network'>> {
  await mockDelay(200);
  if (isOffline()) return fail('network');
  const found = findSession(await readDatabase(), sessionId);
  if (!found) return fail('notFound');
  const { invoice, payment } = found;
  return succeed({
    amount: invoice.amount,
    reference: invoice.reference,
    isOpen: payment.status === 'open',
    returnAddress: getInvoiceAddress(invoice.id),
  });
}

/** `closed`: this page was used already, or the payment was cancelled. Nothing is charged. */
export async function finishCheckout(
  sessionId: string,
  outcome: CheckoutOutcome,
): Promise<Result<undefined, 'notFound' | 'closed' | 'network'>> {
  await mockDelay();
  if (isOffline()) return fail('network');
  return updateDatabase((database) => {
    const found = findSession(database, sessionId);
    if (!found) return fail('notFound');
    const { invoice, payment } = found;
    const now = getServerTime();
    const status = getInvoiceStatus(invoice, now);
    if (payment.status !== 'open' || status === 'paid' || status === 'cancelled') {
      return fail('closed');
    }
    if (outcome === 'success') {
      payment.status = 'confirming';
      touchInvoice(invoice);
      if (!database.holdsCardConfirmations) payment.confirmAt = now + confirmationDelay;
    } else {
      payment.status = outcome === 'declined' ? 'declined' : 'abandoned';
      payment.decidedAt = now;
      if (outcome === 'declined') payment.reason = 'Declined by the card’s bank';
    }
    return succeed(undefined);
  });
}

function findSession({ invoices }: Database, sessionId: string) {
  for (const invoice of invoices) {
    for (const payment of invoice.payments) {
      if (payment.method === 'card' && payment.sessionId === sessionId) return { invoice, payment };
    }
  }
  return undefined;
}
