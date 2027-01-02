// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// Only for admins: every function goes through `readAsAdmin` or `changeAsAdmin`. An IBAN is only in
// the answer of `showIban`. It must never be in another answer, an address or a log message.
import type { AdminError, Handled } from '@/types/admin';
import type { ListPage, ListQuery } from '@/types/list';
import type { PayoutRecord, PayoutRow, PayoutsSummary, UsedReference } from '@/types/payout';
import type { Result } from '@/types/result';
import type { Pkr } from '@/types/submission';
import { formatIban } from '@/utils/iban';
import { isSameDay } from '@/utils/moments';
import { normalizeReference } from '@/utils/transferReference';

import {
  changeAsAdmin,
  findUnchanged,
  readAsAdmin,
  toHandled,
  toLastAction,
} from './mock/admin';
import type { Database, StoredBankAccount, StoredSubmission } from './mock/database';
import { queryList } from './mock/queryList';
import { fail, succeed } from './mock/server';
import { settings } from './mock/settings';
import {
  findPayouts,
  getAgreedPrice,
  getDeviceName,
  getVerifiedAt,
  saveChange,
  toTime,
} from './mock/submissions';

type ReadError = AdminError | 'notFound';

export function getPayouts(
  query: ListQuery,
): Promise<Result<ListPage<PayoutRow> & PayoutsSummary, AdminError>> {
  return readAsAdmin(({ database, now }) => {
    const ready = findPayouts(database).map((submission) => toRow(database, submission, now));
    const paid = database.submissions
      .filter(({ payment }) => payment)
      .map((submission) => toRow(database, submission, now))
      .sort((a, b) => toTime(b.paid?.at ?? '') - toTime(a.paid?.at ?? ''));
    const page = queryList([...ready, ...paid], query, {
      searchIn: ({ reference }) => [reference],
      tabs: { ready: (row) => !row.paid, paid: (row) => row.paid !== undefined },
    });
    return succeed({
      ...page,
      readyCount: ready.length,
      readyAmount: ready.reduce((sum, { amount }) => sum + amount, 0),
    });
  });
}

/** Ready to pay or paid. Others are `notFound`. */
export function getPayout(reference: string): Promise<Result<PayoutRecord, ReadError>> {
  return readAsAdmin(({ database, stamp, now }) => {
    const submission = database.submissions.find((item) => item.reference === reference);
    if (submission?.status !== 'deviceVerified' && submission?.status !== 'paid') {
      return fail('notFound');
    }
    const account = findBankAccount(database, submission);
    const { changedAt } = account;
    const warnFrom = now - settings.accountWarningDays * 24 * 60 * 60 * 1000;
    return succeed({
      ...toRow(database, submission, now),
      version: submission.version,
      accountVersion: account.version,
      lastAction: toLastAction(submission, stamp),
      accountTitle: account.accountTitle,
      accountChangedAt: changedAt && toTime(changedAt) >= warnFrom ? changedAt : undefined,
      isRevised: submission.revisedOffer?.decision === 'approved',
    });
  });
}

/** Saves who saw it before it answers. Copying it counts as seeing it. */
export function showIban(
  reference: string,
  { accountVersion }: { accountVersion: number },
): Promise<Result<{ iban: string }, ReadError | 'accountChanged'> | Handled> {
  return changeAsAdmin(({ database, stamp }) => {
    const submission = database.submissions.find((item) => item.reference === reference);
    if (!submission) return fail('notFound');
    if (submission.status !== 'deviceVerified') return toHandled(submission);
    const account = findBankAccount(database, submission);
    if (account.version !== accountVersion) return fail('accountChanged');
    database.ibanViews.push({ ...stamp, reference });
    return succeed({ iban: formatIban(account.iban) });
  });
}

/**
 * Once for each device, and with a reference that no other payout has. The amount always comes from
 * the agreed price. The backend needs the same: one atomic update that only matches a verified
 * device, and a unique index on the reference.
 */
export function recordPayment(
  reference: string,
  {
    version,
    accountVersion,
    transferReference,
  }: { version: number; accountVersion: number; transferReference: string },
): Promise<
  Result<undefined, ReadError | 'accountChanged' | 'referenceMissing'> | UsedReference | Handled
> {
  return changeAsAdmin(({ database, stamp }) => {
    const found = findUnchanged(database, reference, version);
    if (!found.ok) return found;
    const { submission } = found;
    const amount = getAgreedPrice(submission);
    if (submission.status !== 'deviceVerified' || amount === undefined) {
      return toHandled(submission);
    }
    const account = findBankAccount(database, submission);
    if (account.version !== accountVersion) return fail('accountChanged');
    const wanted = normalizeReference(transferReference);
    if (!wanted) return fail('referenceMissing');
    const used = database.submissions.find(
      ({ payment }) => payment && normalizeReference(payment.transferReference) === wanted,
    );
    if (used?.payment) {
      const { reference: usedReference, customer, payment } = used;
      return {
        ok: false as const,
        error: 'referenceUsed' as const,
        usedFor: { reference: usedReference, customerName: customer.name, at: payment.paidAt },
      };
    }
    saveChange(
      submission,
      {
        status: 'paid',
        payment: {
          amount,
          paidAt: stamp.at,
          transferReference: transferReference.trim().toUpperCase(),
          bankName: account.bankName,
          accountLast4: getLast4(account),
          by: stamp,
        },
      },
      stamp,
    );
    return succeed(undefined);
  });
}

function toRow(database: Database, submission: StoredSubmission, now: number): PayoutRow {
  const { reference, customer, payment } = submission;
  const account = findBankAccount(database, submission);
  return {
    reference,
    customerName: customer.name,
    deviceName: getDeviceName(submission),
    // As it was when it was paid, also when the customer has another account now.
    bankName: payment?.bankName ?? account.bankName,
    last4: payment?.accountLast4 ?? getLast4(account),
    amount: payment?.amount ?? getPrice(submission),
    verifiedAt: getVerifiedAt(submission),
    isVerifiedToday: isSameDay(getVerifiedAt(submission), new Date(now).toISOString()),
    paid: payment && {
      at: payment.paidAt,
      transferReference: payment.transferReference,
      by: payment.by.adminName,
    },
  };
}

function getPrice(submission: StoredSubmission): Pkr {
  const amount = getAgreedPrice(submission);
  if (amount === undefined) throw new Error(`${submission.reference} has no agreed price.`);
  return amount;
}

/** A pickup cannot be booked without one, so a verified device always has one. */
function findBankAccount({ bankAccounts }: Database, { customer, reference }: StoredSubmission) {
  const account = bankAccounts.find(({ customerId }) => customerId === customer.id);
  if (!account) throw new Error(`${reference} has no bank account.`);
  return account;
}

function getLast4({ iban }: StoredBankAccount): string {
  return iban.slice(-4);
}
