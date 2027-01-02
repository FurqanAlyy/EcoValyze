// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// Only for admins. The app records money that the bank received. It never moves or returns any.
import type { AdminError, Handled } from '@/types/admin';
import type { ServerMoment } from '@/types/auction';
import type { InvoiceStatus } from '@/types/invoice';
import type { ListPage, ListQuery } from '@/types/list';
import type {
  BankTransfer,
  InvalidFields,
  PaymentRecord,
  PaymentRow,
  PaymentsRow,
  PaymentsSummary,
  ReleaseState,
  TransferFields,
  TransferRecord,
  TransferRow,
  UsedNumber,
  UsedTransfer,
  VerifyError,
} from '@/types/recyclerPayment';
import type { Result } from '@/types/result';
import { compareTransfer, needsNote } from '@/utils/compareTransfer';
import { formatPkr } from '@/utils/formatPkr';
import { formatDeadline } from '@/utils/moments';
import { toIsoDate } from '@/utils/pakistanTime';
import { checkTransferFields, cleanTransferFields } from '@/utils/transferFields';

import { changeAsAdmin, readAsAdmin, toHandled, toLastAction } from './mock/admin';
import { findActiveAuction } from './mock/auctions';
import type {
  AdminStamp,
  Database,
  StoredInvoice,
  StoredPurchase,
  StoredTransfer,
} from './mock/database';
import { atTime, getDay } from './mock/dates';
import { getHistory } from './mock/history';
import {
  closeCardPages,
  findWaitingTransfer,
  getInvoiceStatus,
  getNextInvoiceChange,
  getNextTransferId,
  isSame,
  isVerified,
  isWaiting,
  needsRefund,
  settleInvoice,
  toIso,
  toPaymentDetails,
  touchInvoice,
} from './mock/payments';
import { queryList } from './mock/queryList';
import { fail, succeed } from './mock/server';
import { settings } from './mock/settings';
import { logAction } from './mock/submissions';
import {
  findDevices,
  findLot,
  getAuctionedLot,
  getLotStage,
  getSeal,
  isSealBroken,
  sumWeights,
} from './mock/warehouse';

/** The invoices, or the transfers without one on the tab `transfers`. */
export function getRecyclerPayments(
  query: ListQuery,
): Promise<Result<ListPage<PaymentsRow> & PaymentsSummary & ServerMoment, AdminError>> {
  return readAsAdmin(({ database, now }) => {
    const invoices = database.invoices
      .flatMap((invoice) => toRow(database, invoice, now) ?? [])
      .sort((a, b) => b.soldAt.localeCompare(a.soldAt));
    const transfers = database.transfers
      .filter(({ invoiceId }) => invoiceId === undefined)
      .sort((a, b) => b.receivedOn.localeCompare(a.receivedOn) || b.id.localeCompare(a.id))
      .map((transfer): TransferRow => ({ kind: 'transfer', ...toTransfer(database, transfer) }));
    const hasStatus = (...statuses: InvoiceStatus[]) => (row: PaymentRow) =>
      statuses.includes(row.status);
    const isReady = ({ release }: PaymentRow) => release === 'ready' || release === 'sealBroken';
    const invoicePage = queryList(invoices, query, {
      searchIn: ({ lot, companyName, id }) => [lot, companyName, id],
      tabs: {
        all: () => true,
        verify: hasStatus('verifying'),
        due: hasStatus('due', 'failed', 'refused'),
        overdue: hasStatus('overdue'),
        release: isReady,
        collected: ({ release }) => release === 'collected',
      },
    });
    const transferPage = queryList(transfers, query, {
      searchIn: ({ sender, reference, bankNumber }) => [sender, reference, bankNumber],
    });
    const changes = database.invoices.flatMap((item) => getNextInvoiceChange(item, now) ?? []);
    return succeed({
      ...(query.tab === 'transfers' ? transferPage : invoicePage),
      tabCounts: { ...invoicePage.tabCounts, transfers: transfers.length },
      overdueCount: invoices.filter(hasStatus('overdue')).length,
      verifyCount: invoices.filter(hasStatus('verifying')).length,
      readyCount: invoices.filter(isReady).length,
      refundCount: transfers.filter((transfer) => transfer.needsRefund).length,
      serverTime: toIso(now),
      nextChangeAt: changes.length > 0 ? toIso(Math.min(...changes)) : undefined,
    });
  });
}

/** An invoice by its ID, such as "INV-0012", or a bank transfer, such as "BT-0001". */
export function getPaymentRecord(
  id: string,
): Promise<Result<(PaymentRecord | TransferRecord) & ServerMoment, AdminError | 'notFound'>> {
  return readAsAdmin(({ database, stamp, now }) => {
    const invoice = database.invoices.find((item) => item.id === id);
    const nextChange = invoice && getNextInvoiceChange(invoice, now);
    const moment = {
      serverTime: toIso(now),
      nextChangeAt: nextChange === undefined ? undefined : toIso(nextChange),
    };
    if (invoice) {
      const record = toRecord(database, invoice, stamp, now);
      return record ? succeed({ ...record, ...moment }) : fail('notFound');
    }
    const transfer = database.transfers.find((item) => item.id === id);
    if (!transfer) return fail('notFound');
    return succeed({ ...toTransferRecord(database, transfer, stamp, now), ...moment });
  });
}

/** What the bank statement says. The backend needs a unique index on the transaction number. */
export function addTransfer(
  input: TransferFields,
): Promise<Result<{ id: string }, AdminError> | InvalidFields<keyof TransferFields> | UsedNumber> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const fields = cleanTransferFields(input);
    const problem = findProblem(database, fields, now);
    if (problem) return problem;
    const id = getNextTransferId(database);
    database.transfers.push({ ...fields, id, version: 1, recorded: stamp, corrections: [] });
    return succeed({ id });
  });
}

/** Only while it belongs to no invoice. What it said before is kept. */
export function correctTransfer(
  id: string,
  { version, ...input }: TransferFields & { version: number },
): Promise<
  | Result<undefined, AdminError | 'notFound'>
  | InvalidFields<keyof TransferFields>
  | UsedNumber
  | Handled
> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const transfer = database.transfers.find((item) => item.id === id);
    if (!transfer) return fail('notFound');
    if (transfer.version !== version || !isWaiting(transfer)) return toHandled(transfer);
    const fields = cleanTransferFields(input);
    const problem = findProblem(database, fields, now, transfer);
    if (problem) return problem;
    transfer.corrections.push({ ...stamp, before: toFields(transfer) });
    Object.assign(transfer, fields);
    touchTransfer(transfer, stamp);
    return succeed(undefined);
  });
}

/**
 * Marks money that belongs to no invoice, or takes the mark away without a reason. It is only a note
 * for the team: the app does not send the money back, and does not know if anybody did.
 */
export function setNeedsRefund(
  id: string,
  { version, reason }: { version: number; reason?: string },
): Promise<Result<undefined, AdminError | 'notFound' | 'reasonMissing'> | Handled> {
  return changeAsAdmin(({ database, stamp }) => {
    const transfer = database.transfers.find((item) => item.id === id);
    if (!transfer) return fail('notFound');
    if (transfer.version !== version || transfer.invoiceId) return toHandled(transfer);
    const written = reason?.trim();
    if (written !== undefined && written.length < settings.reasonLength) {
      return fail('reasonMissing');
    }
    transfer.refund = written === undefined ? undefined : { ...stamp, reason: written };
    touchTransfer(transfer, stamp);
    return succeed(undefined);
  });
}

type VerifyInput = {
  version: number;
  transferId: string;
  transferVersion: number;
  /** Needed when the reference, the sender or the transfer number differs. */
  note?: string;
};

/** The transfer pays the invoice, and the lot can be released. See `settleInvoice`. */
export function verifyPayment(
  invoiceId: string,
  { version, transferId, transferVersion, note }: VerifyInput,
): Promise<Result<undefined, VerifyError> | UsedTransfer | Handled> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const invoice = database.invoices.find(({ id }) => id === invoiceId);
    const transfer = database.transfers.find(({ id }) => id === transferId);
    if (!invoice || !transfer) return fail('notFound');
    if (invoice.version !== version) return toHandled(invoice);
    if (!canMatch(getInvoiceStatus(invoice, now))) return fail('notPayable');
    const paid = database.invoices.find(({ id }) => id === transfer.invoiceId);
    if (paid) {
      const by = transfer.lastAction?.adminName;
      return { ok: false, error: 'transferUsed', lot: paid.lot, by } as const;
    }
    if (transfer.version !== transferVersion) return toHandled(transfer);
    if (!isWaiting(transfer)) return fail('transferNotWaiting');
    const comparison = compareTransfer(
      {
        amount: invoice.amount,
        reference: invoice.reference,
        companyName: invoice.buyer.name,
        sentNumber: getSent(invoice)?.transferReference,
      },
      transfer,
    );
    if (!comparison.amount) return fail('amountDiffers');
    const written = note?.trim() || undefined;
    if (needsNote(comparison) && !written) return fail('noteMissing');
    settleInvoice(invoice, transfer, stamp, written);
    logAction(
      database,
      invoice.id,
      stamp,
      'Payment verified',
      [`${formatPkr(transfer.amount)}, ${transfer.bankNumber}`, written].filter(Boolean).join('. '),
    );
    return succeed(undefined);
  });
}

/** The recycler sees the reason, and can send the details again. The bank transfer stays unmatched. */
export function refuseTransfer(
  invoiceId: string,
  { version, reason }: { version: number; reason: string },
): Promise<Result<undefined, AdminError | 'notFound' | 'notWaiting' | 'reasonMissing'> | Handled> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const invoice = database.invoices.find(({ id }) => id === invoiceId);
    if (!invoice) return fail('notFound');
    if (invoice.version !== version) return toHandled(invoice);
    const sent = getSent(invoice);
    // A card payment is never decided by an admin.
    if (!sent) return fail('notWaiting');
    const written = reason.trim();
    if (written.length < settings.reasonLength) return fail('reasonMissing');
    sent.status = 'refused';
    sent.decidedAt = now;
    sent.decidedBy = stamp.adminName;
    sent.reason = written;
    touchInvoice(invoice, stamp);
    logAction(database, invoice.id, stamp, 'Transfer not accepted', written);
    return succeed(undefined);
  });
}

export function extendDeadline(
  invoiceId: string,
  { version, dueAt }: { version: number; dueAt: string },
): Promise<Result<undefined, AdminError | 'notFound' | 'notOverdue' | 'deadlineInvalid'> | Handled> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const invoice = database.invoices.find(({ id }) => id === invoiceId);
    if (!invoice) return fail('notFound');
    if (invoice.version !== version) return toHandled(invoice);
    if (getInvoiceStatus(invoice, now) !== 'overdue') return fail('notOverdue');
    const next = new Date(dueAt).getTime();
    if (!getDeadlines(now).includes(next)) return fail('deadlineInvalid');
    const before = toIso(invoice.dueAt);
    invoice.dueAt = next;
    touchInvoice(invoice, stamp);
    logAction(
      database,
      invoice.id,
      stamp,
      'Deadline extended',
      `${formatDeadline(before)} to ${formatDeadline(toIso(next))}`,
    );
    return succeed(undefined);
  });
}

/**
 * Ends the invoice, and the lot goes back to Bulk lots with its seal. Not while anything is being
 * checked: a transfer that the company sent, a card payment, or money on the bank account with the
 * reference of this invoice.
 */
export function cancelSale(
  invoiceId: string,
  { version }: { version: number },
): Promise<
  | Result<undefined, AdminError | 'notFound' | 'notOverdue' | 'beingChecked' | 'transferWaiting'>
  | Handled
> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const invoice = database.invoices.find(({ id }) => id === invoiceId);
    if (!invoice) return fail('notFound');
    const status = getInvoiceStatus(invoice, now);
    if (status === 'verifying' || status === 'confirming') return fail('beingChecked');
    if (invoice.version !== version) return toHandled(invoice);
    if (status !== 'overdue') return fail('notOverdue');
    if (findWaitingTransfer(database, invoice)) return fail('transferWaiting');
    closeCardPages(invoice, now);
    invoice.cancelledAt = now;
    invoice.cancelledBy = stamp.adminName;
    touchInvoice(invoice, stamp);
    logAction(database, invoice.id, stamp, 'Sale cancelled');
    return succeed(undefined);
  });
}

/** Why the lot is locked, or that it can leave. Every API for the release uses this. */
export function getReleaseState(
  database: Database,
  invoice: StoredInvoice,
  purchase: StoredPurchase,
  now: number,
): ReleaseState {
  const status = getInvoiceStatus(invoice, now);
  if (status === 'cancelled') return 'cancelled';
  if (status === 'overdue') return 'overdue';
  if (status === 'verifying' || status === 'confirming') return 'notVerified';
  if (status !== 'paid') return 'notPaid';
  if (purchase.collected) return 'collected';
  return isSealBroken(database, purchase) ? 'sealBroken' : 'ready';
}

/** The day that it was paid. Before it, the lot cannot have left. */
export function getPaidAt(invoice: StoredInvoice, now: number): number | undefined {
  const payment = invoice.payments.find((item) => isVerified(item, now));
  if (!payment) return undefined;
  return payment.decidedAt ?? (payment.method === 'card' ? payment.confirmAt : undefined);
}

/** The transfer that the company sent and nobody decided on yet. */
function getSent({ payments }: StoredInvoice) {
  const last = payments.at(-1);
  return last?.method === 'bank' && last.status === 'checking' ? last : undefined;
}

/** Also before the company sent anything, because the money can be there first. */
function canMatch(status: InvoiceStatus): boolean {
  return status !== 'paid' && status !== 'cancelled' && status !== 'confirming';
}

/** As in the design: three days at 5 pm, from the day after tomorrow, and not on a Sunday. */
function getDeadlines(now: number): number[] {
  return [2, 3, 4, 5]
    .map((offset) => getDay(new Date(now), offset))
    .filter((day) => new Date(day).getUTCDay() !== 0)
    .slice(0, 3)
    .map((day) => new Date(atTime(day, '17:00')).getTime());
}

/** The list in the form is this long. Older days are allowed too, back to the payment. */
const releaseDayCount = 7;

function getReleaseDays(paidAt: number | undefined, now: number): string[] {
  if (paidAt === undefined) return [];
  const first = toIsoDate(new Date(paidAt));
  return Array.from({ length: releaseDayCount }, (_, index) => getDay(new Date(now), -index)).filter(
    (day) => day >= first,
  );
}

function touchTransfer(transfer: StoredTransfer, stamp: AdminStamp): void {
  transfer.version += 1;
  transfer.lastAction = stamp;
}

function findProblem(
  { transfers, invoices }: Database,
  fields: TransferFields,
  now: number,
  own?: StoredTransfer,
): InvalidFields<keyof TransferFields> | UsedNumber | undefined {
  const errors = checkTransferFields(fields, toIsoDate(new Date(now)));
  if (Object.keys(errors).length > 0) return { ok: false, error: 'invalid', fields: errors };
  const used = transfers.find(
    (item) => item !== own && isSame(item.bankNumber, fields.bankNumber),
  );
  if (!used) return undefined;
  const lot = invoices.find(({ id }) => id === used.invoiceId)?.lot;
  return { ok: false, error: 'numberUsed', id: used.id, lot, receivedOn: used.receivedOn };
}

function toFields({ amount, sender, reference, bankNumber, receivedOn }: TransferFields) {
  return { amount, sender, reference, bankNumber, receivedOn };
}

function toTransfer(database: Database, transfer: StoredTransfer): BankTransfer {
  const { id, version } = transfer;
  return { id, version, ...toFields(transfer), needsRefund: needsRefund(database, transfer) };
}

function findPurchase({ purchases }: Database, invoice: StoredInvoice) {
  return purchases.find(({ invoiceId }) => invoiceId === invoice.id);
}

function toRow(database: Database, invoice: StoredInvoice, now: number): PaymentRow | undefined {
  const purchase = findPurchase(database, invoice);
  if (!purchase) return undefined;
  const { id, lot, buyer, amount, issuedAt } = invoice;
  return {
    kind: 'invoice',
    id,
    lot,
    companyName: buyer.name,
    amount,
    status: getInvoiceStatus(invoice, now),
    release: getReleaseState(database, invoice, purchase, now),
    soldAt: toIso(issuedAt),
  };
}

function toRecord(
  database: Database,
  invoice: StoredInvoice,
  stamp: AdminStamp,
  now: number,
): PaymentRecord | undefined {
  const { id, version, lot: name, reference, buyer, amount, dueAt, cancelledAt } = invoice;
  const purchase = findPurchase(database, invoice);
  const auction = database.auctions.find((item) => item.id === invoice.auctionId);
  const lot = findLot(database, name);
  if (!purchase || !auction || !lot) return undefined;
  const contents = getAuctionedLot(database, { lot: name, seal: purchase.seal ?? auction.seal });
  const status = getInvoiceStatus(invoice, now);
  const release = getReleaseState(database, invoice, purchase, now);
  const payment = toPaymentDetails(invoice, now);
  const sent = getSent(invoice);
  const last = invoice.payments.at(-1);
  const verified = invoice.payments.find((item) => isVerified(item, now));
  const transfer = database.transfers.find((item) => item.invoiceId === id);
  const broken = release === 'sealBroken' ? lot.seals.at(-1) : undefined;
  const isForThis = (item: StoredTransfer) => isSame(item.reference, reference);
  const waiting = canMatch(status)
    ? database.transfers
        .filter(isWaiting)
        .sort(
          (a, b) =>
            Number(isForThis(b)) - Number(isForThis(a)) || b.receivedOn.localeCompare(a.receivedOn),
        )
    : [];
  const { collected } = purchase;
  return {
    kind: 'invoice',
    id,
    version,
    lastAction: toLastAction(invoice, stamp),
    lot: name,
    reference,
    companyName: buyer.name,
    category: contents.category,
    deviceCount: contents.devices.length,
    weightKg: contents.weightKg,
    amount,
    status,
    dueAt: toIso(dueAt),
    sent: sent && {
      transferReference: sent.transferReference,
      receiptName: sent.receipt?.name,
      at: toIso(sent.startedAt),
    },
    refused:
      last?.method === 'bank' && last.status === 'refused'
        ? { reason: last.reason ?? '', by: last.decidedBy, at: toIso(last.decidedAt ?? now) }
        : undefined,
    card:
      payment?.method === 'card' && status !== 'paid'
        ? { startedAt: payment.startedAt, reason: payment.reason }
        : undefined,
    paid: verified && {
      method: verified.method,
      at: toIso(getPaidAt(invoice, now) ?? now),
      by: verified.method === 'bank' ? verified.decidedBy : undefined,
      transfer: transfer && toTransfer(database, transfer),
      note: verified.method === 'bank' ? verified.note : undefined,
    },
    cancelled:
      cancelledAt === undefined ? undefined : { at: toIso(cancelledAt), by: invoice.cancelledBy },
    transfers: waiting.map((item) => toTransfer(database, item)),
    hasWaitingTransfer: waiting.some(isForThis),
    lateTransfers:
      cancelledAt === undefined
        ? []
        : database.transfers
            .filter((item) => item.invoiceId === undefined && isForThis(item))
            .map((item) => toTransfer(database, item)),
    deadlines: status === 'overdue' ? getDeadlines(now).map(toIso) : [],
    release,
    seal: getSeal(lot)?.number,
    brokenSeal: broken?.opened && {
      number: broken.number,
      note: broken.opened.reason,
      photoName: broken.opened.photo?.name,
      by: broken.opened.adminName,
      at: broken.opened.at,
    },
    expectedGrams: sumWeights(findDevices(database, name)),
    maxDifferencePercent: settings.sealDifferencePercent,
    releaseDays: getReleaseDays(getPaidAt(invoice, now), now),
    collected: collected && {
      by: collected.by,
      vehicle: collected.vehicle,
      at: toIso(collected.at),
      seal: collected.seal,
      signature: collected.signature,
      recordedBy: collected.recorded.adminName,
      recordedAt: collected.recorded.at,
    },
    canAuctionAgain:
      status === 'cancelled' &&
      getLotStage(database, lot, now) === 'sealed' &&
      !findActiveAuction(database, name, now),
    history: getHistory(database, id),
  };
}

function toTransferRecord(
  database: Database,
  transfer: StoredTransfer,
  stamp: AdminStamp,
  now: number,
): TransferRecord {
  const { recorded, refund, corrections, invoiceId } = transfer;
  const { invoices } = database;
  const matched = invoices.find(({ id }) => id === invoiceId);
  const cancelled = invoices.find(
    (item) => item.cancelledAt !== undefined && isSame(item.reference, transfer.reference),
  );
  return {
    kind: 'transfer',
    ...toTransfer(database, transfer),
    lastAction: toLastAction(transfer, stamp),
    recorded: { by: recorded.adminName, at: recorded.at },
    matched: matched && { invoiceId: matched.id, lot: matched.lot, companyName: matched.buyer.name },
    refund: refund && { reason: refund.reason, by: refund.adminName, at: refund.at },
    cancelledSale:
      cancelled && !matched ? { invoiceId: cancelled.id, lot: cancelled.lot } : undefined,
    suggestions: isWaiting(transfer)
      ? invoices
          .filter(
            (item) =>
              canMatch(getInvoiceStatus(item, now)) &&
              (item.amount === transfer.amount || isSame(item.reference, transfer.reference)),
          )
          .map(({ id, lot, buyer, amount }) => ({
            invoiceId: id,
            lot,
            companyName: buyer.name,
            amount,
          }))
      : [],
    corrections: corrections.map(({ adminName, at, before }) => ({ by: adminName, at, before })),
    today: toIsoDate(new Date(now)),
  };
}
