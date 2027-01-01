// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// The types and error codes are the contract the screens rely on.
import type { PendingVerification, Session, User } from '@/types/auth';
import type { Result } from '@/types/result';

import {
  addAccount,
  expiredCode,
  findByEmail,
  findById,
  normalizeEmail,
  offlineEmail,
  validCode,
  type MockAccount,
} from './mock/accounts';

export type RegisterInput = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
};
export type RegisterError = 'emailInUse' | 'network';

export type LogInInput = { email: string; password: string };
export type LogInSuccess =
  | { status: 'loggedIn'; session: Session }
  | { status: 'unverified'; pending: PendingVerification };
/** Never says which of the two fields is wrong. */
export type LogInError = 'invalidCredentials' | 'network';

export type VerifyEmailInput = { verificationId: string; code: string };
export type VerifyEmailError = 'wrongCode' | 'expiredCode' | 'network';

export type ChangeEmailInput = { verificationId: string; email: string };
export type ChangeEmailError = 'emailInUse' | 'network';

export type RestoreSessionError = 'invalidSession' | 'network';

export type ResetPasswordInput = { resetToken: string; password: string };
export type ResetLinkError = 'linkExpired' | 'network';

const tokenPrefix = 'mock-session:';
const resetPrefix = 'mock-reset:';

/** Creates a consumer and emails a code. The role is never an input. */
export async function register(
  input: RegisterInput,
): Promise<Result<PendingVerification, RegisterError>> {
  await mockDelay();
  const email = normalizeEmail(input.email);
  if (email === offlineEmail) return fail('network');
  if (findByEmail(email)) return fail('emailInUse');
  const account: MockAccount = {
    id: `mock-${Date.now()}`,
    fullName: input.fullName,
    email,
    phone: input.phone,
    password: input.password,
    role: 'consumer',
    verified: false,
  };
  addAccount(account);
  return succeed(toPending(account));
}

/** For an unverified account with the right password, emails a code instead of logging in. */
export async function logIn(input: LogInInput): Promise<Result<LogInSuccess, LogInError>> {
  await mockDelay();
  if (normalizeEmail(input.email) === offlineEmail) return fail('network');
  const account = findByEmail(input.email);
  if (!account || account.password !== input.password) return fail('invalidCredentials');
  if (!account.verified) return succeed({ status: 'unverified', pending: toPending(account) });
  return succeed({ status: 'loggedIn', session: toSession(account) });
}

/** Marks the account as verified and logs it in. */
export async function verifyEmail(
  input: VerifyEmailInput,
): Promise<Result<Session, VerifyEmailError>> {
  await mockDelay();
  if (input.code === expiredCode) return fail('expiredCode');
  const account = findById(input.verificationId);
  if (!account || input.code !== validCode) return fail('wrongCode');
  account.verified = true;
  return succeed(toSession(account));
}

export async function resendCode(_verificationId: string): Promise<Result<null, 'network'>> {
  await mockDelay();
  return succeed(null);
}

/** Changes the email of an unverified account and sends a new code to it. */
export async function changeEmail(
  input: ChangeEmailInput,
): Promise<Result<PendingVerification, ChangeEmailError>> {
  await mockDelay();
  const account = findById(input.verificationId);
  if (!account) return fail('network');
  const owner = findByEmail(input.email);
  if (owner && owner.id !== account.id) return fail('emailInUse');
  account.email = normalizeEmail(input.email);
  return succeed(toPending(account));
}

/** Exchanges the saved token for its user when the app starts. */
export async function restoreSession(token: string): Promise<Result<User, RestoreSessionError>> {
  await mockDelay();
  const account = token.startsWith(tokenPrefix)
    ? findById(token.slice(tokenPrefix.length))
    : undefined;
  return account ? succeed(toUser(account)) : fail('invalidSession');
}

/** Ends the session on the server. */
export async function logOut(_token: string): Promise<Result<null, 'network'>> {
  await mockDelay();
  return succeed(null);
}

/** Succeeds whether or not the account exists, so it cannot be used to find accounts. */
export async function requestPasswordReset(email: string): Promise<Result<null, 'network'>> {
  await mockDelay();
  return normalizeEmail(email) === offlineEmail ? fail('network') : succeed(null);
}

/** Gets the email a reset link belongs to. */
export async function checkResetLink(
  resetToken: string,
): Promise<Result<{ email: string }, ResetLinkError>> {
  await mockDelay();
  const account = findByResetToken(resetToken);
  return account ? succeed({ email: account.email }) : fail('linkExpired');
}

export async function resetPassword(
  input: ResetPasswordInput,
): Promise<Result<null, ResetLinkError>> {
  await mockDelay();
  const account = findByResetToken(input.resetToken);
  if (!account) return fail('linkExpired');
  account.password = input.password;
  return succeed(null);
}

/** Mock only. The token that the emailed reset link would carry. */
export function createMockResetToken(email: string): string {
  return `${resetPrefix}${normalizeEmail(email)}`;
}

function findByResetToken(resetToken: string): MockAccount | undefined {
  return resetToken.startsWith(resetPrefix)
    ? findByEmail(resetToken.slice(resetPrefix.length))
    : undefined;
}

function toUser({ id, fullName, email, role }: MockAccount): User {
  return { id, fullName, email, role };
}

function toSession(account: MockAccount): Session {
  return { token: `${tokenPrefix}${account.id}`, user: toUser(account) };
}

function toPending(account: MockAccount): PendingVerification {
  return { verificationId: account.id, email: account.email };
}

function succeed<Data>(data: Data): { ok: true; data: Data } {
  return { ok: true, data };
}

function fail<ErrorCode extends string>(error: ErrorCode): { ok: false; error: ErrorCode } {
  return { ok: false, error };
}

function mockDelay(): Promise<void> {
  const milliseconds = process.env.NODE_ENV === 'test' ? 0 : 800;
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
