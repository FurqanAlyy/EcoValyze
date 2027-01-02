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
import { getServerTime } from './mock/clock';
import {
  readDatabase,
  updateDatabase,
  type Database,
  type StoredInvoice,
} from './mock/database';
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
import { getAuctionedLot, isSealBroken } from './mock/warehouse';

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
    .flatMap(({ invoiceId }) =>
      findPurchase(database, company.id, ({ id }) => id === invoiceId) ?? [],
    );
  const payable = purchases
    .map(({ invoice }) => invoice)
    .filter((invoice) => isPayable(getInvoiceStatus(invoice, now)))
    .sort((a, b) => a.dueAt - b.dueAt);
  const changes = purchases.flatMap(({ invoice }) => getNextInvoiceChange(invoice, now) ?? []);
  const page = queryList(
    purchases.map((purchase) => toRow(purchase, now)),
    query,
    {
      searchIn: ({ reference }) => [reference],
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

/** By its payment reference. Another company's purchase is also `notFound`. */
export async function getPurchase(
  reference: string,
): Promise<Result<PurchaseDetails, ReadError>> {
  await mockDelay(200);
  if (isOffline()) return fail('network');
  const database = await readDatabase();
  const company = findCurrentCompany(database);
  if (!company) return fail('notAllowed');
  const found = findPurchase(database, company.id, (item) => item.reference === reference);
  if (!found) return fail('notFound');
  const { purchase, invoice, lot: contents } = found;
  const now = getServerTime();
  const row = toRow(found, now);
  const { seal, receivedAt, sealedAt } = contents.custody;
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
    isSealBroken: isSealBroken(database, purchase),
    disposal: disposal && { fileName: disposal.file.name, sentAt: toIso(disposal.at) },
    devices: contents.devices,
    serverTime: toIso(now),
    nextChangeAt: nextChange === undefined ? undefined : toIso(nextChange),
  });
}

/**
 * Only for a collected lot. The lot is recycled after it. It says that the company sent a document,
 * and not that EcoValyze checked or certified the recycling. Sending it again changes nothing.
 */
export async function sendDisposalDocument(
  reference: string,
  uploadId: string,
): Promise<Result<undefined, ReadError | 'notCollected' | 'uploadMissing'>> {
  const token = tokenStore.read();
  await mockDelay(0);
  if (isOffline()) return fail('network');
  return updateDatabase((database) => {
    const company = findCurrentCompany(database, token);
    if (!company) return fail('notAllowed');
    const found = findPurchase(database, company.id, (item) => item.reference === reference);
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
  reference: string,
  kind: PrintableKind,
): Promise<Result<PrintableDocument, ReadError | 'notReady'>> {
  await mockDelay(200);
  if (isOffline()) return fail('network');
  const database = await readDatabase();
  const company = findCurrentCompany(database);
  if (!company) return fail('notAllowed');
  const found = findPurchase(database, company.id, (item) => item.reference === reference);
  if (!found) return fail('notFound');
  return toPrintable(found, kind, getServerTime());
}

/** For the company that bought it, and for the handover record of an admin. */
export function toPrintable(
  { purchase, invoice, lot: contents, sold }: FoundPurchase,
  kind: PrintableKind,
  now: number,
): Result<PrintableDocument, 'notReady'> {
  const status = getInvoiceStatus(invoice, now);
  const { collected } = purchase;
  if (kind === 'receipt' && status !== 'paid') return fail('notReady');
  if (kind === 'handover' && !collected) return fail('notReady');
  return succeed({
    kind,
    reference: invoice.reference,
    lot: invoice.lot,
    invoiceId: invoice.id,
    category: contents.category,
    deviceCount: contents.devices.length,
    weightKg: kind === 'handover' ? contents.weightKg : sold.weightKg,
    // An invoice and a receipt say what was sold, and a handover what was handed over.
    seal: kind === 'handover' ? contents.custody.seal : sold.custody.seal,
    amount: invoice.amount,
    buyer: invoice.buyer,
    issuedAt: toIso(invoice.issuedAt),
    dueAt: toIso(invoice.dueAt),
    status,
    payment: toPaymentDetails(invoice, now),
    collected: collected && {
      at: toIso(collected.at),
      by: collected.by,
      vehicle: collected.vehicle,
      signature: collected.signature,
    },
  });
}

type FoundPurchase = NonNullable<ReturnType<typeof findPurchase>>;

export function findPurchase(
  database: Database,
  companyId: string,
  matches: (invoice: StoredInvoice) => boolean,
) {
  const invoice = findInvoice(database, companyId, matches);
  const purchase = database.purchases.find((item) => item.invoiceId === invoice?.id);
  const auction = database.auctions.find(({ id }) => id === invoice?.auctionId);
  if (!purchase || !invoice || !auction) return undefined;
  return {
    purchase,
    invoice,
    /** As it is now, also when it was weighed and sealed again. */
    lot: getAuctionedLot(database, { lot: auction.lot, seal: purchase.seal ?? auction.seal }),
    /** As it was in the auction. */
    sold: getAuctionedLot(database, auction),
  };
}

function toRow(
  { purchase, invoice, lot }: FoundPurchase,
  now: number,
): PurchaseRow {
  return {
    reference: invoice.reference,
    lot: purchase.lot,
    invoiceId: invoice.id,
    category: lot.category,
    photo: lot.photo,
    deviceCount: lot.devices.length,
    weightKg: lot.weightKg,
    price: purchase.price,
    payment: getInvoiceStatus(invoice, now),
    handover: getHandover(invoice, purchase, now),
    boughtAt: toIso(purchase.boughtAt),
  };
}
