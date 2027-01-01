// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { PickupDay, PickupRequest, SavedContact } from '@/types/pickup';
import type { Result } from '@/types/result';
import type { Submission } from '@/types/submission';

import { takePickupProblem } from './mock/options';
import { addPickup, fillWindow, findPickupDays } from './mock/pickups';
import { withSubmission } from './mock/request';
import { fail, getCurrentAccount, mockDelay, succeed } from './mock/server';

export type PickupDetails = { submission: Submission; contact: SavedContact; days: PickupDay[] };

export type ConfirmPickupError =
  | 'invalidSession'
  | 'network'
  | 'notFound'
  /** There is no accepted offer. */
  | 'notAllowed'
  | 'invalidDetails'
  /** The time was taken or is now too soon. Load the times again. */
  | 'timeUnavailable'
  | 'noBankAccount';

/** Everything needed to choose a pickup, except the bank account. */
export function getPickupDetails(
  submissionId: string,
): Promise<Result<PickupDetails, 'invalidSession' | 'network' | 'notFound'>> {
  return withSubmission(submissionId, ({ account, submission, now }) =>
    succeed({
      submission,
      contact: {
        address: account.address ?? '',
        area: account.area ?? null,
        phone: account.phone,
      },
      days: findPickupDays(now),
    }),
  );
}

/** Only the times that can be booked now. */
export async function getPickupDays(): Promise<Result<PickupDay[], 'invalidSession' | 'network'>> {
  await mockDelay();
  return (await getCurrentAccount())
    ? succeed(findPickupDays(new Date()))
    : fail('invalidSession');
}

/** The server checks everything again. Confirming twice returns the same pickup. */
export function confirmPickup(
  submissionId: string,
  request: PickupRequest,
): Promise<Result<Submission, ConfirmPickupError>> {
  return withSubmission(submissionId, ({ account, submission, now }) => {
    if (takePickupProblem('noConnection')) return fail('network');
    if (takePickupProblem('fullWindow')) fillWindow(request);
    const result = addPickup(account, submission, request, now);
    return typeof result === 'string' ? fail(result) : succeed(result);
  });
}
