// Mock implementation. Replace the function body with an HTTP call when the backend is ready.
import type { ImpactReport } from '@/types/impact';
import type { Result } from '@/types/result';

import { calculateImpact } from './mock/impact';
import { withAccount } from './mock/request';
import { succeed } from './mock/server';
import { findSubmissionsOf } from './mock/submissions';

/** Calculated by the server from the logged-in user's paid devices. */
export function getImpact(): Promise<Result<ImpactReport, 'invalidSession' | 'network'>> {
  return withAccount(({ account, now }) =>
    succeed(calculateImpact(findSubmissionsOf(account.id, now))),
  );
}
