// Mock only. Who makes a request, and what they may do. It comes only from the session token.
import { tokenStore } from '@/auth/tokenStore';
import type { Session, User } from '@/types/auth';
import type { BuyerBlock } from '@/types/auction';
import { toIsoDate } from '@/utils/pakistanTime';

import { getServerTime } from './clock';
import type { Database, StoredAccount, StoredCompany } from './database';
import { getInvoiceStatus } from './payments';

/** Calls with this email fail as if there were no connection, the same as in the mobile app. */
export const offlineEmail = 'offline@example.com';

export function findByEmail(database: Database, email: string): StoredAccount | undefined {
  return database.accounts.find((account) => account.email === normalizeEmail(email));
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Pass the token that came with the request when something was waited for since. */
export function findCurrentAccount(
  database: Database,
  token = tokenStore.read(),
): StoredAccount | undefined {
  const session = database.sessions.find((item) => item.token === token);
  const account = database.accounts.find(({ id }) => id === session?.accountId);
  return account?.suspension ? undefined : account;
}

export function findCurrentCompany(
  database: Database,
  token = tokenStore.read(),
): StoredCompany | undefined {
  const account = findCurrentAccount(database, token);
  return account?.role === 'recycler'
    ? database.companies.find(({ id }) => id === account.companyId)
    : undefined;
}

/** Why a company cannot accept a price. Every mock function that accepts one must check this. */
export function getBuyerBlock(database: Database, company: StoredCompany): BuyerBlock | undefined {
  if (company.status !== 'approved') return company.status;
  const now = getServerTime();
  const approval = company.documents.find(({ type }) => type === 'environmental');
  // It is still valid on its last day.
  if (approval?.expiresOn && approval.expiresOn < toIsoDate(new Date(now))) {
    return 'approvalExpired';
  }
  const isOverdue = database.invoices.some(
    (invoice) => invoice.companyId === company.id && getInvoiceStatus(invoice, now) === 'overdue',
  );
  return isOverdue ? 'paymentOverdue' : undefined;
}

/** Undefined for consumers and agents, who have no access to the web app. */
export function toUser(database: Database, account: StoredAccount): User | undefined {
  const { id, fullName, email, role } = account;
  if (role === 'admin') return { id, fullName, email, role };
  const company = database.companies.find((item) => item.id === account.companyId);
  if (role !== 'recycler' || !company) return undefined;
  return { id, fullName, email, role, company: { name: company.name, status: company.status } };
}

export function createSession(database: Database, account: StoredAccount): Session | undefined {
  const user = toUser(database, account);
  if (!user) return undefined;
  const token = crypto.randomUUID();
  database.sessions.push({ token, accountId: account.id });
  return { token, user };
}

export function endSessions(database: Database, accountId: string): void {
  database.sessions = database.sessions.filter((session) => session.accountId !== accountId);
}
