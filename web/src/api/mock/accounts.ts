// Mock only. The rules for accounts, which the backend needs too.
import type { AccountStatus, OpenWork, UserRecord, UserRow } from '@/types/user';
import { toIsoDate } from '@/utils/pakistanTime';

import { toLastAction } from './admin';
import type { AdminStamp, Database, StoredAccount } from './database';
import { getHistory } from './history';
import { getInvoiceStatus } from './payments';
import { findPayouts, getAgreedPrice, getDeviceName } from './submissions';

export function getAccountStatus({ suspension, invited }: StoredAccount): AccountStatus {
  return suspension ? 'suspended' : invited ? 'invited' : 'active';
}

const isActiveAdmin = (account: StoredAccount) =>
  account.role === 'admin' && getAccountStatus(account) === 'active';

/** Someone must always be able to log in as an admin. */
export function isLastAdmin({ accounts }: Database, account: StoredAccount): boolean {
  return isActiveAdmin(account) && accounts.filter(isActiveAdmin).length === 1;
}

export function findOpenWork(database: Database, account: StoredAccount, now: number): OpenWork {
  const { id, role, companyId } = account;
  const payouts = role === 'consumer' ? findPayouts(database) : [];
  return {
    pickups: database.submissions
      .flatMap(({ pickup, ...submission }) => {
        const isOwn = role === 'agent' ? pickup?.agentId === id : submission.customer.id === id;
        return pickup && isOwn && submission.status === 'pickupScheduled'
          ? [
              {
                reference: submission.reference,
                date: pickup.date,
                timeWindow: pickup.timeWindow,
                deviceName: getDeviceName(submission),
                isStarted: pickup.verificationStartedAt !== undefined,
              },
            ]
          : [];
      })
      .sort((a, b) => a.date.localeCompare(b.date)),
    payouts: payouts
      .filter(({ customer }) => customer.id === id)
      .map((submission) => ({
        reference: submission.reference,
        deviceName: getDeviceName(submission),
        amount: getAgreedPrice(submission) ?? 0,
      })),
    invoices: database.invoices
      .filter((invoice) => companyId !== undefined && invoice.companyId === companyId)
      .flatMap((invoice) => {
        const status = getInvoiceStatus(invoice, now);
        const { id: invoiceId, lot, amount } = invoice;
        return status === 'paid' || status === 'cancelled'
          ? []
          : [{ id: invoiceId, lot, amount, isOverdue: status === 'overdue' }];
      }),
  };
}

export function toUserRow({ submissions }: Database, account: StoredAccount, now: number): UserRow {
  const { id, fullName, email, role, createdAt, area } = account;
  const today = toIsoDate(new Date(now));
  return {
    id,
    name: fullName,
    email,
    role,
    status: getAccountStatus(account),
    joinedAt: createdAt,
    deviceCount: submissions.filter(({ customer }) => customer.id === id).length,
    area,
    pickupsToday: submissions.filter(
      ({ pickup, status }) =>
        pickup?.agentId === id && pickup.date === today && status === 'pickupScheduled',
    ).length,
  };
}

/** Everything an admin may know. Passwords and IBANs are left out on purpose. */
export function toUserRecord(
  database: Database,
  account: StoredAccount,
  stamp: AdminStamp,
  now: number,
): UserRecord {
  const { id, version, phone, suspension } = account;
  const invitation = database.resets.find(
    (reset) => reset.accountId === id && reset.isInvitation && reset.expiresAt > now,
  );
  return {
    ...toUserRow(database, account, now),
    version,
    lastAction: toLastAction(account, stamp),
    phone,
    isMe: id === stamp.adminId,
    isLastAdmin: isLastAdmin(database, account),
    suspension: suspension && {
      reason: suspension.reason,
      by: suspension.adminName,
      at: suspension.at,
    },
    hasPassword: !account.invited,
    invitationEndsAt: invitation && new Date(invitation.expiresAt).toISOString(),
    open: findOpenWork(database, account, now),
    history: getHistory(database, id),
  };
}
