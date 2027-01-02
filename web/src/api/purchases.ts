// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import { tokenStore } from '@/auth/tokenStore';
import type { ServerMoment } from '@/types/auction';
import { isPayable, type InvoiceStatus } from '@/types/invoice';
import type { ListPage, ListQuery } from '@/types/list';
import type {
  PrintableDocument,
  PrintableKind,
  PurchaseDetails,
  PurchaseRow,
  PurchasesSummary,
} from '@/types/purchase';
import type { Result } from '@/types/result';

import { findCurrentCompany } from './mock/access';
import { getCustody } from './mock/auctions';
import { getServerTime } from './mock/clock';
import { readDatabase, updateDatabase, type Database } from './mock/database';
import { createDevices, sampleLots } from './mock/lots';
import {
  findInvoice,
  getHandover,
  getInvoiceStatus,
  getNextInvoiceChange,
  toIso,
  toPaymentDetails,
} from './mock/payments';
import { queryList } from './mock/queryList';
import { fail, isOffline, mockDelay, succeed } from './mock/server';

type ReadError = 'notFound' | 'notAllowed' | 'network';

/** As the filter calls them. */
const paymentGroups: Partial<Record<InvoiceStatus, InvoiceStatus>> = {
  confirming: 'verifying',
  refused: 'failed',
};

export async function getPurchases(
  query: ListQuery,
): Promise<
  Result<ListPage<PurchaseRow> & PurchasesSummary & ServerMoment, 'notAllowed' | 'network'>
> {
  await mockDelay(200);
  if (isOffline()) return fail('network');
  const database = await readDatabase();
  const company = findCurrentCompany(database);
  if (!company) return fail('notAllowed');
  const now = getServerTime();
  const purchases = database.purchases
    .filter(({ companyId }) => companyId === company.id)
    .sort((a, b) => b.boughtAt - a.boughtAt)
    .flatMap(({ lot }) => findPurchase(database, company.id, lot) ?? []);
  const payable = purchases
    .map(({ invoice }) => invoice)
    .filter((invoice) => isPayable(getInvoiceStatus(invoice, now)))
    .sort((a, b) => a.dueAt - b.dueAt);
  const changes = purchases.flatMap(({ invoice }) => getNextInvoiceChange(invoice, now) ?? []);
  const page = queryList(
    purchases.map((purchase) => toRow(purchase, now)),
    query,
    {
      searchIn: ({ lot }) => [lot],
      filters: {
        payment: ({ payment }, value) => (paymentGroups[payment] ?? payment) === value,
        handover: ({ handover }, value) => handover === value,
      },
    },
  );
  return succeed({
    ...page,
    lotCount: purchases.length,
    dueCount: payable.length,
    nextPayment: payable[0] && { invoiceId: payable[0].id, amount: payable[0].amount },
    serverTime: toIso(now),
    nextChangeAt: changes.length > 0 ? toIso(Math.min(...changes)) : undefined,
  });
}

/** Another company's purchase is also `notFound`. */
export async function getPurchase(lot: string): Promise<Result<PurchaseDetails, ReadError>> {
  await mockDelay(200);
  if (isOffline()) return fail('network');
  const database = await readDatabase();
  const company = findCurrentCompany(database);
  if (!company) return fail('notAllowed');
  const found = findPurchase(database, company.id, lot);
  if (!found) return fail('notFound');
  const { purchase, invoice, auction, devices } = found;
  const now = getServerTime();
  const row = toRow(found, now);
  const { seal, receivedAt, sealedAt } = getCustody(auction);
  const payment = toPaymentDetails(invoice, now);
  const nextChange = getNextInvoiceChange(invoice, now);
  const { collected, disposal } = purchase;
  return succeed({
    ...row,
    companyName: invoice.buyer.name,
    payBy: toIso(invoice.dueAt),
    seal,
    receivedAt,
    sealedAt,
    paidAt: row.payment === 'paid' ? payment?.decidedAt : undefined,
    cancelledAt: invoice.cancelledAt === undefined ? undefined : toIso(invoice.cancelledAt),
    collectedAt: collected && toIso(collected.at),
    disposal: disposal && { fileName: disposal.file.name, sentAt: toIso(disposal.at) },
    devices,
    serverTime: toIso(now),
    nextChangeAt: nextChange === undefined ? undefined : toIso(nextChange),
  });
}

/**
 * Only for a collected lot. The lot is recycled after it. It says that the company sent a document,
 * and not that EcoValyze checked or certified the recycling. Sending it again changes nothing.
 */
export async function sendDisposalDocument(
  lot: string,
  uploadId: string,
): Promise<Result<undefined, ReadError | 'notCollected' | 'uploadMissing'>> {
  const token = tokenStore.read();
  await mockDelay(0);
  if (isOffline()) return fail('network');
  return updateDatabase((database) => {
    const company = findCurrentCompany(database, token);
    if (!company) return fail('notAllowed');
    const found = findPurchase(database, company.id, lot);
    if (!found) return fail('notFound');
    const now = getServerTime();
    const handover = getHandover(found.invoice, found.purchase, now);
    if (handover === 'recycled') return succeed(undefined);
    if (handover !== 'collected') return fail('notCollected');
    const upload = database.uploads.find(({ id }) => id === uploadId);
    if (!upload) return fail('uploadMissing');
    found.purchase.disposal = { file: upload.file, at: now };
    database.uploads = database.uploads.filter((item) => item !== upload);
    return succeed(undefined);
  });
}

/** `notReady`: there is no such document yet, such as a receipt before the payment is verified. */
export async function getPrintable(
  lot: string,
  kind: PrintableKind,
): Promise<Result<PrintableDocument, ReadError | 'notReady'>> {
  await mockDelay(200);
  if (isOffline()) return fail('network');
  const database = await readDatabase();
  const company = findCurrentCompany(database);
  if (!company) return fail('notAllowed');
  const found = findPurchase(database, company.id, lot);
  if (!found) return fail('notFound');
  const { purchase, invoice, auction, devices, sample } = found;
  const now = getServerTime();
  const status = getInvoiceStatus(invoice, now);
  const { collected } = purchase;
  if (kind === 'receipt' && status !== 'paid') return fail('notReady');
  if (kind === 'handover' && !collected) return fail('notReady');
  return succeed({
    kind,
    lot,
    invoiceId: invoice.id,
    category: sample.category,
    deviceCount: devices.length,
    weightKg: sample.weightKg,
    seal: getCustody(auction).seal,
    amount: invoice.amount,
    buyer: invoice.buyer,
    issuedAt: toIso(invoice.issuedAt),
    dueAt: toIso(invoice.dueAt),
    status,
    payment: toPaymentDetails(invoice, now),
    collected: collected && { ...collected, at: toIso(collected.at) },
  });
}

function findPurchase(database: Database, companyId: string, lot: string) {
  const purchase = database.purchases.find(
    (item) => item.companyId === companyId && item.lot === lot,
  );
  const invoice = findInvoice(database, companyId, (item) => item.lot === lot);
  const auction = database.auctions.find((item) => item.lot === lot);
  if (!purchase || !invoice || !auction) return undefined;
  const sample = sampleLots[auction.sample];
  return { purchase, invoice, auction, sample, devices: createDevices(lot, auction.sample) };
}

function toRow(
  { purchase, invoice, sample, devices }: NonNullable<ReturnType<typeof findPurchase>>,
  now: number,
): PurchaseRow {
  return {
    lot: purchase.lot,
    invoiceId: invoice.id,
    category: sample.category,
    photo: sample.photo,
    deviceCount: devices.length,
    weightKg: sample.weightKg,
    price: purchase.price,
    payment: getInvoiceStatus(invoice, now),
    handover: getHandover(invoice, purchase, now),
    boughtAt: toIso(purchase.boughtAt),
  };
}
