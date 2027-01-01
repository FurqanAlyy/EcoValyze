// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { Result } from '@/types/result';

import { fail, getCurrentAccount, mockDelay, succeed } from './mock/server';

export type GetUnreadCountError = 'invalidSession' | 'network';

/** Mock only. Accounts that are not listed have no unread notifications. */
const unreadCounts: Partial<Record<string, number>> = { 'mock-consumer': 1, 'mock-several': 1 };

/** How many notifications the logged-in user has not read. */
export async function getUnreadCount(): Promise<Result<number, GetUnreadCountError>> {
  await mockDelay();
  const account = await getCurrentAccount();
  return account ? succeed(unreadCounts[account.id] ?? 0) : fail('invalidSession');
}
