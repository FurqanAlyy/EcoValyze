import type { User, UserRole } from '@/types/auth';
import type { Result } from '@/types/result';

import { mockDelay, succeed } from './mock/server';
import { sampleUsers } from './mock/users';

/** Who is logged in. Until the log in page exists, the address chooses the sample user. */
export async function getCurrentUser(role: UserRole): Promise<Result<User, 'network'>> {
  await mockDelay(0);
  return succeed(sampleUsers[role]);
}

export async function logOut(): Promise<Result<null, 'network'>> {
  await mockDelay(0);
  return succeed(null);
}
