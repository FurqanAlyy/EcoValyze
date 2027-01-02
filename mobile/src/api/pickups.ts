// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { PickupDay, PickupRequest, SavedContact } from '@/types/pickup';
import type { Result } from '@/types/result';
import type { Submission } from '@/types/submission';

import { takePickupProblem, takeUpdateProblem } from './mock/options';
import {
  addPickup,
  fillWindow,
  findPickupDays,
  movePickup,
  setCancelled,
  startVerification,
} from './mock/pickups';
import { withSubmission } from './mock/request';
import { fail, getCurrentAccount, mockDelay, succeed } from './mock/server';

export type PickupDetails = { submission: Submission; contact: SavedContact; days: PickupDay[] };

export type CancelPickupError =
  | 'invalidSession'
  | 'network'
  | 'notFound'
  /** There is no accepted offer, or no pickup to change. */
  | 'notAllowed'
  /** The agent has started, so the pickup can no longer be changed or cancelled. */
  | 'alreadyStarted';

export type ConfirmPickupError =
  | CancelPickupError
  | 'invalidDetails'
  /** The time was taken or is now too soon. Load the times again. */
  | 'timeUnavailable'
  | 'noBankAccount';

/** Everything needed to choose a pickup, except the bank account. */
export function getPickupDetails(
  submissionId: string,
): Promise<Result<PickupDetails, 'invalidSession' | 'network' | 'notFound'>> {
  return withSubmission(submissionId, ({ account, submission, now }) => {
    // After a visit that was closed, the same place is the best guess.
    const last = submission.closedVisit?.pickup;
    const address = last ?? account.addresses?.find(({ isDefault }) => isDefault);
    return succeed({
      submission,
      contact: {
        address: address?.address ?? '',
        area: address?.area ?? null,
        phone: last?.phone ?? account.phone,
      },
      days: findPickupDays(now),
    });
  });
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

/** The same checks as a new pickup. Refused once the agent has started checking the device. */
export function changePickup(
  submissionId: string,
  request: PickupRequest,
): Promise<Result<Submission, ConfirmPickupError>> {
  return withSubmission(submissionId, ({ account, submission, now }) => {
    if (takeUpdateProblem('noConnection') || takePickupProblem('noConnection')) {
      return fail('network');
    }
    if (takePickupProblem('fullWindow')) fillWindow(request);
    const current = takeUpdateProblem('agentStarted')
      ? startVerification(submission, now)
      : submission;
    const result = movePickup(account, current, request, now);
    return typeof result === 'string' ? fail(result) : succeed(result);
  });
}

/** Free of charge. Refused once the agent has started checking the device. */
export function cancelPickup(submissionId: string): Promise<Result<Submission, CancelPickupError>> {
  return withSubmission(submissionId, ({ submission, now }) => {
    if (takeUpdateProblem('noConnection')) return fail('network');
    const current = takeUpdateProblem('agentStarted')
      ? startVerification(submission, now)
      : submission;
    const result = setCancelled(current, now);
    if (typeof result !== 'string') return succeed(result);
    return fail(result === 'alreadyStarted' ? result : 'notAllowed');
  });
}
