// Mock only. Who makes a request, and what they may do. It comes only from the session token.
import { tokenStore } from '@/auth/tokenStore';
import type { Session, User } from '@/types/auth';

import type { Database, StoredAccount, StoredCompany } from './database';

/** Calls with this email fail as if there were no connection, the same as in the mobile app. */
export const offlineEmail = 'offline@example.com';

export function findByEmail(database: Database, email: string): StoredAccount | undefined {
  return database.accounts.find((account) => account.email === normalizeEmail(email));
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function findCurrentAccount(database: Database): StoredAccount | undefined {
  const token = tokenStore.read();
  const session = database.sessions.find((item) => item.token === token);
  const account = database.accounts.find(({ id }) => id === session?.accountId);
  return account?.suspended ? undefined : account;
}

export function findCurrentCompany(database: Database): StoredCompany | undefined {
  const account = findCurrentAccount(database);
  return account?.role === 'recycler'
    ? database.companies.find(({ id }) => id === account.companyId)
    : undefined;
}

/** Every mock function that accepts a price, pays or collects a lot must check this first. */
export function canBuy(company: StoredCompany | undefined): boolean {
  return company?.status === 'approved';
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
