// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// Only for admins. A lot leaves once, and never before its payment is verified.
import type { AdminError, Handled } from '@/types/admin';
import type { SealError, SealInput, UsedSeal } from '@/types/lot';
import type {
  InvalidFields,
  ReleaseField,
  ReleaseInput,
  ReleaseState,
} from '@/types/recyclerPayment';
import type { PrintableDocument } from '@/types/purchase';
import type { Result } from '@/types/result';
import type { IsoDate } from '@/types/submission';
import { isPhoto } from '@/utils/files';
import { toIsoDate } from '@/utils/pakistanTime';
import { isSignature } from '@/utils/signature';
import { isVehicleNumber } from '@/utils/vehicleNumber';

import { changeAsAdmin, readAsAdmin, toHandled } from './mock/admin';
import type { Database, StoredInvoice, StoredLot, StoredPurchase } from './mock/database';
import { atTime } from './mock/dates';
import { touchInvoice } from './mock/payments';
import { fail, succeed } from './mock/server';
import { settings } from './mock/settings';
import { logAction } from './mock/submissions';
import { addSeal, findLot, getSeal, recordHandover, touchLot } from './mock/warehouse';
import { findPurchase, toPrintable } from './purchases';
import { getPaidAt, getReleaseState } from './recyclerPayments';

/** The state says why it cannot leave. */
type Locked = { ok: false; error: 'locked'; state: ReleaseState };

/**
 * One change: the history of every device, the purchase of the recycler and the handover record. The
 * backend needs one transaction that only matches a purchase that was not collected.
 */
export function releaseLot(
  invoiceId: string,
  { version, collectedBy, vehicle, date, isSealIntact, signature }: ReleaseInput,
): Promise<Result<undefined, AdminError | 'notFound'> | InvalidFields<ReleaseField> | Locked | Handled> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const found = find(database, invoiceId, now);
    if (!found) return fail('notFound');
    const { invoice, purchase, lot, state } = found;
    if (invoice.version !== version) return toHandled(invoice);
    if (state !== 'ready') return { ok: false, error: 'locked', state } as const;
    const paidAt = getPaidAt(invoice, now) ?? now;
    const fields = check({ collectedBy, vehicle, date, isSealIntact, signature }, paidAt, now);
    const seal = getSeal(lot);
    if (!seal || Object.keys(fields).length > 0) {
      return { ok: false, error: 'invalid', fields } as const;
    }
    const isToday = date === toIsoDate(new Date(now));
    purchase.collected = {
      // Only the day is asked, so an earlier one gets the middle of that day.
      at: isToday ? now : Math.max(paidAt, new Date(atTime(date, '12:00')).getTime()),
      by: collectedBy.trim(),
      vehicle: vehicle.trim().toUpperCase(),
      seal: seal.number,
      signature,
      recorded: stamp,
    };
    recordHandover(database, lot.lot, purchase.collected, invoice.buyer.name);
    touchInvoice(invoice, stamp);
    touchLot(lot, stamp);
    const { by, vehicle: car } = purchase.collected;
    logAction(database, invoice.id, stamp, 'Lot released', `${by}, ${car}, seal ${seal.number}`);
    return succeed(undefined);
  });
}

function check(
  input: Omit<ReleaseInput, 'version'>,
  paidAt: number,
  now: number,
): Partial<Record<ReleaseField, string>> {
  const errors: Partial<Record<ReleaseField, string>> = {};
  if (!input.collectedBy.trim()) errors.collectedBy = 'Enter the name of the person collecting.';
  if (!isVehicleNumber(input.vehicle)) errors.vehicle = 'Enter the vehicle number, like LEB-4827.';
  const problem = checkDate(input.date, paidAt, now);
  if (problem) errors.date = problem;
  if (!input.isSealIntact) errors.isSealIntact = 'Check the seal.';
  if (!isSignature(input.signature)) errors.signature = 'Ask the collector to sign.';
  return errors;
}

function checkDate(date: IsoDate, paidAt: number, now: number): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Choose the day.';
  if (date > toIsoDate(new Date(now))) return 'The date cannot be in the future.';
  return date < toIsoDate(new Date(paidAt))
    ? 'The date cannot be before the payment was verified.'
    : undefined;
}

/** The same record that the recycler can print. */
export function getHandoverRecord(
  invoiceId: string,
): Promise<Result<PrintableDocument, AdminError | 'notFound' | 'notReady'>> {
  return readAsAdmin(({ database, now }) => {
    const buyer = database.purchases.find((item) => item.invoiceId === invoiceId);
    const found =
      buyer && findPurchase(database, buyer.companyId, (invoice) => invoice.id === invoiceId);
    return found ? toPrintable(found, 'handover', now) : fail('notFound');
  });
}

/** From then on the lot is locked, also after a refresh, until it is sealed again. */
export function reportBrokenSeal(
  invoiceId: string,
  { version, note, uploadId }: { version: number; note: string; uploadId: string },
): Promise<
  Result<undefined, AdminError | 'notFound' | 'noteMissing' | 'photoMissing'> | Locked | Handled
> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const found = find(database, invoiceId, now);
    if (!found) return fail('notFound');
    const { invoice, lot, state } = found;
    if (invoice.version !== version) return toHandled(invoice);
    const seal = getSeal(lot);
    if (state !== 'ready' || !seal) return { ok: false, error: 'locked', state } as const;
    const written = note.trim();
    if (written.length < settings.reasonLength) return fail('noteMissing');
    const upload = database.uploads.find(({ id, file }) => id === uploadId && isPhoto(file));
    if (!upload) return fail('photoMissing');
    seal.opened = { ...stamp, reason: written, photo: upload.file };
    database.uploads = database.uploads.filter((item) => item !== upload);
    touchLot(lot, stamp);
    touchInvoice(invoice, stamp);
    logAction(database, invoice.id, stamp, `Seal ${seal.number} found broken`, written);
    return succeed(undefined);
  });
}

/** Weighs and seals with a new number, with the same rules as every other lot. */
export function sealAgain(
  invoiceId: string,
  { version, ...input }: SealInput,
): Promise<Result<undefined, SealError> | Handled | UsedSeal> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const found = find(database, invoiceId, now);
    if (!found) return fail('notFound');
    const { invoice, purchase, lot, state } = found;
    if (invoice.version !== version) return toHandled(invoice);
    if (state !== 'sealBroken') return fail('notReady');
    const answer = addSeal(database, lot, input, stamp);
    if (!answer.ok) return answer;
    purchase.seal = getSeal(lot)?.number;
    touchInvoice(invoice, stamp);
    logAction(database, invoice.id, stamp, 'Weighed and sealed again', `Seal ${purchase.seal}`);
    return answer;
  });
}

type Found = {
  invoice: StoredInvoice;
  purchase: StoredPurchase;
  lot: StoredLot;
  state: ReleaseState;
};

function find(database: Database, invoiceId: string, now: number): Found | undefined {
  const invoice = database.invoices.find(({ id }) => id === invoiceId);
  const purchase = database.purchases.find((item) => item.invoiceId === invoiceId);
  const lot = invoice && findLot(database, invoice.lot);
  if (!invoice || !purchase || !lot) return undefined;
  return { invoice, purchase, lot, state: getReleaseState(database, invoice, purchase, now) };
}
