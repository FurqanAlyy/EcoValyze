// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// The page never sends an amount, and only the server decides that an invoice is paid.
import { getProviderAddress } from '@/auth/access';
import { tokenStore } from '@/auth/tokenStore';
import type { InvoiceDetails } from '@/types/invoice';
import type { Result } from '@/types/result';
import { normalizeReference } from '@/utils/transferReference';

import { findCurrentAccount, findCurrentCompany } from './mock/access';
import { getServerTime } from './mock/clock';
import { readDatabase, updateDatabase, type Database, type StoredInvoice } from './mock/database';
import {
  bankAccount,
  closeCardPages,
  findInvoice,
  getHandover,
  getInvoiceStatus,
  getNextInvoiceChange,
  toIso,
  toPaymentDetails,
  touchInvoice,
} from './mock/payments';
import { fail, isOffline, mockDelay, succeed } from './mock/server';
import { getAuctionedLot } from './mock/warehouse';

/** Another company's invoice is also `notFound`, so nobody learns that it exists. */
type ReadError = 'notFound' | 'notAllowed' | 'network';
/** Why a new payment cannot start. */
export type PaymentError = ReadError | 'alreadyPaid' | 'saleCancelled' | 'beingChecked';
export type TransferError = PaymentError | 'referenceInvalid' | 'referenceUsed' | 'uploadMissing';

export async function getInvoice(id: string): Promise<Result<InvoiceDetails, ReadError>> {
  await mockDelay(200);
  if (isOffline()) return fail('network');
  const database = await readDatabase();
  const company = findCurrentCompany(database);
  const account = findCurrentAccount(database);
  if (!company || !account) return fail('notAllowed');
  const invoice = findInvoice(database, company.id, (item) => item.id === id);
  const auction = database.auctions.find((item) => item.id === invoice?.auctionId);
  const purchase = database.purchases.find(({ invoiceId }) => invoiceId === invoice?.id);
  if (!invoice || !auction || !purchase) return fail('notFound');

  const now = getServerTime();
  const { lot, reference, amount, buyer, issuedAt, dueAt, firstDueAt, cancelledAt, payments } = invoice;
  const { category, weightKg, devices } = getAuctionedLot(database, auction);
  const last = payments.at(-1);
  const nextChange = getNextInvoiceChange(invoice, now);
  return succeed({
    id,
    lot,
    category,
    weightKg,
    deviceCount: devices.length,
    companyName: buyer.name,
    contactEmail: account.email,
    amount,
    issuedAt: toIso(issuedAt),
    dueAt: toIso(dueAt),
    firstDueAt: dueAt > firstDueAt ? toIso(firstDueAt) : undefined,
    status: getInvoiceStatus(invoice, now),
    handover: getHandover(invoice, purchase, now),
    cancelledAt: cancelledAt === undefined ? undefined : toIso(cancelledAt),
    account: { ...bankAccount, reference },
    lastAttemptId: last?.attemptId,
    payment: toPaymentDetails(invoice, now),
    cardPage:
      last?.method === 'card' && last.status === 'open'
        ? getProviderAddress(last.sessionId)
        : undefined,
    cardWasCancelled: last?.status === 'abandoned',
    serverTime: toIso(now),
    nextChangeAt: nextChange === undefined ? undefined : toIso(nextChange),
  });
}

/**
 * Opens a payment at the card provider and returns the address of its page. Sending the same attempt
 * again, or starting one while a page is open, returns the page that exists.
 */
export async function startCardPayment(
  id: string,
  attemptId: string,
): Promise<Result<{ address: string }, PaymentError>> {
  return changeInvoice(id, (_database, invoice, now) => {
    const existing = invoice.payments.find(
      (payment) => payment.attemptId === attemptId || payment.status === 'open',
    );
    if (existing?.method === 'card') {
      return succeed({ address: getProviderAddress(existing.sessionId) });
    }
    const problem = getPaymentProblem(invoice, now);
    if (problem) return fail(problem);
    const sessionId = crypto.randomUUID();
    invoice.payments.push({
      attemptId,
      method: 'card',
      sessionId,
      status: 'open',
      startedAt: now,
    });
    return succeed({ address: getProviderAddress(sessionId) });
  });
}

/** Closes the provider's page, to pay by bank transfer instead. Not when it was already paid there. */
export async function closeCardPayment(id: string): Promise<Result<undefined, PaymentError>> {
  return changeInvoice(id, (_database, invoice, now) => {
    const problem = getPaymentProblem(invoice, now);
    if (problem) return fail(problem);
    closeCardPages(invoice, now);
    return succeed(undefined);
  });
}

export type TransferInput = { attemptId: string; transferReference: string; uploadId: string };

/** Sends a transfer to the admin. Sending the same attempt again changes nothing. */
export async function sendTransfer(
  id: string,
  { attemptId, transferReference, uploadId }: TransferInput,
): Promise<Result<undefined, TransferError>> {
  return changeInvoice(id, (database, invoice, now) => {
    if (invoice.payments.some((payment) => payment.attemptId === attemptId)) {
      return succeed(undefined);
    }
    const problem = getPaymentProblem(invoice, now);
    if (problem) return fail(problem);
    if (!normalizeReference(transferReference)) return fail('referenceInvalid');
    if (isReferenceUsed(database, invoice, transferReference)) return fail('referenceUsed');
    const upload = database.uploads.find((item) => item.id === uploadId);
    if (!upload) return fail('uploadMissing');
    closeCardPages(invoice, now);
    invoice.payments.push({
      attemptId,
      method: 'bank',
      status: 'checking',
      transferReference: transferReference.trim(),
      receipt: upload.file,
      startedAt: now,
    });
    touchInvoice(invoice);
    database.uploads = database.uploads.filter((item) => item !== upload);
    return succeed(undefined);
  });
}

/** One payment at a time. */
function getPaymentProblem(
  invoice: StoredInvoice,
  now: number,
): 'alreadyPaid' | 'saleCancelled' | 'beingChecked' | undefined {
  const status = getInvoiceStatus(invoice, now);
  if (status === 'paid') return 'alreadyPaid';
  if (status === 'cancelled') return 'saleCancelled';
  return status === 'verifying' || status === 'confirming' ? 'beingChecked' : undefined;
}

/** In any company's payment. Only a refused transfer of the same invoice can be sent again. */
function isReferenceUsed(
  { invoices, transfers }: Database,
  invoice: StoredInvoice,
  transferReference: string,
): boolean {
  const wanted = normalizeReference(transferReference);
  // The admin may have accepted one with another number than the company wrote.
  const isPaidWith = transfers.some(
    ({ bankNumber, invoiceId }) =>
      invoiceId !== undefined && normalizeReference(bankNumber) === wanted,
  );
  if (isPaidWith) return true;
  return invoices.some((item) =>
    item.payments.some(
      (payment) =>
        payment.method === 'bank' &&
        normalizeReference(payment.transferReference) === wanted &&
        !(item === invoice && payment.status === 'refused'),
    ),
  );
}

async function changeInvoice<Data, Failure extends string>(
  id: string,
  change: (database: Database, invoice: StoredInvoice, now: number) => Result<Data, Failure>,
): Promise<Result<Data, Failure | ReadError>> {
  const token = tokenStore.read();
  await mockDelay();
  if (isOffline()) return fail('network');
  return updateDatabase<Result<Data, Failure | ReadError>>((database) => {
    const company = findCurrentCompany(database, token);
    if (!company) return fail('notAllowed');
    const invoice = findInvoice(database, company.id, (item) => item.id === id);
    return invoice ? change(database, invoice, getServerTime()) : fail('notFound');
  });
}
