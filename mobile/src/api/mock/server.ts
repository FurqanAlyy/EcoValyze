// Mock only. Shared by the mock versions of the API functions.
import { tokenStore } from '@/auth/tokenStore';

import { findById, type MockAccount } from './accounts';

const tokenPrefix = 'mock-session:';

export function createSessionToken(account: MockAccount): string {
  return `${tokenPrefix}${account.id}`;
}

export function findBySessionToken(token: string | null): MockAccount | undefined {
  return token?.startsWith(tokenPrefix) ? findById(token.slice(tokenPrefix.length)) : undefined;
}

/**
 * The account that is making the request. It comes only from the session token, so a screen cannot
 * ask for another user's data. The real API sends the token and the server finds the user.
 */
export async function getCurrentAccount(): Promise<MockAccount | undefined> {
  return findBySessionToken(await tokenStore.read());
}

export function succeed<Data>(data: Data): { ok: true; data: Data } {
  return { ok: true, data };
}

export function fail<ErrorCode extends string>(error: ErrorCode): { ok: false; error: ErrorCode } {
  return { ok: false, error };
}

export function mockDelay(): Promise<void> {
  const milliseconds = process.env.NODE_ENV === 'test' ? 0 : 800;
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
