// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// The types and error codes are the contract the pages rely on.
import type { Session, User } from '@/types/auth';
import type { Result } from '@/types/result';

import {
  createSession,
  endSessions,
  findByEmail,
  findCurrentAccount,
  normalizeEmail,
  offlineEmail,
  toUser,
} from './mock/access';
import { readDatabase, updateDatabase, type Database } from './mock/database';
import { hashPassword, isPassword } from './mock/passwords';
import { fail, mockDelay, succeed } from './mock/server';

export type LogInInput = { email: string; password: string };
/**
 * `invalidCredentials` never says which field is wrong. The other two are only sent after the right
 * password, so they cannot be used to find accounts.
 */
export type LogInError = 'invalidCredentials' | 'suspended' | 'mobileOnly' | 'network';
export type ResetLinkError = 'linkExpired' | 'network';
export type ResetPasswordInput = { resetToken: string; password: string };

const resetLinkLifetime = 30 * 60 * 1000;

export async function logIn({ email, password }: LogInInput): Promise<Result<Session, LogInError>> {
  await mockDelay();
  if (normalizeEmail(email) === offlineEmail) return fail('network');
  const account = findByEmail(await readDatabase(), email);
  if (!account || !(await isPassword(password, account.password))) {
    return fail('invalidCredentials');
  }
  if (account.suspended) return fail('suspended');
  const session = await updateDatabase((database) => createSession(database, account));
  return session ? succeed(session) : fail('mobileOnly');
}

/** The user of this tab's session, with the latest company status. */
export async function restoreSession(): Promise<Result<User, 'invalidSession' | 'network'>> {
  await mockDelay(0);
  const database = await readDatabase();
  const account = findCurrentAccount(database);
  const user = account && toUser(database, account);
  return user ? succeed(user) : fail('invalidSession');
}

/** Ends the session on the server too, so an old token stops working. */
export async function logOut(token: string): Promise<Result<null, 'network'>> {
  await updateDatabase((database) => {
    database.sessions = database.sessions.filter((session) => session.token !== token);
  });
  return succeed(null);
}

/** Succeeds whether or not the account exists, so it cannot be used to find accounts. */
export async function requestPasswordReset(email: string): Promise<Result<null, 'network'>> {
  await mockDelay();
  if (normalizeEmail(email) === offlineEmail) return fail('network');
  await updateDatabase((database) => {
    const account = findByEmail(database, email);
    if (!account) return;
    // Only the newest link works. Without email, it is shown on the development page.
    database.resets = database.resets.filter(({ accountId }) => accountId !== account.id);
    database.resets.push({
      token: crypto.randomUUID(),
      accountId: account.id,
      expiresAt: Date.now() + resetLinkLifetime,
    });
  });
  return succeed(null);
}

/** Gets the email a reset link belongs to. */
export async function checkResetLink(
  resetToken: string,
): Promise<Result<{ email: string }, ResetLinkError>> {
  await mockDelay();
  const account = findByResetToken(await readDatabase(), resetToken);
  return account ? succeed({ email: account.email }) : fail('linkExpired');
}

/** The link works once. Every session of the account ends. */
export async function resetPassword({
  resetToken,
  password,
}: ResetPasswordInput): Promise<Result<null, ResetLinkError>> {
  await mockDelay();
  const hash = await hashPassword(password);
  return updateDatabase((database) => {
    const account = findByResetToken(database, resetToken);
    if (!account) return fail('linkExpired');
    account.password = hash;
    database.resets = database.resets.filter(({ accountId }) => accountId !== account.id);
    endSessions(database, account.id);
    return succeed(null);
  });
}

function findByResetToken(database: Database, token: string) {
  const reset = database.resets.find((item) => item.token === token);
  return reset && reset.expiresAt > Date.now()
    ? database.accounts.find(({ id }) => id === reset.accountId)
    : undefined;
}
