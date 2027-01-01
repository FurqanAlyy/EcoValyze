// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { Result } from '@/types/result';
import type { Submission } from '@/types/submission';
import { isOfferExpired } from '@/utils/offers';

import {
  expireOffer,
  findOrMakeOffer,
  renewOffer,
  sendForPrice,
  setAccepted,
  setDeclined,
} from './mock/offers';
import { takeOfferProblem, takeUpdateProblem } from './mock/options';
import { withSubmission } from './mock/request';
import { setAnswer, type RevisedAnswer } from './mock/revisedOffers';
import { fail, succeed } from './mock/server';

/** `notAllowed`: the offer was answered or replaced, so load it again. */
export type OfferError = 'invalidSession' | 'network' | 'notFound' | 'notAllowed';

/** The server decides whether the offer has expired, because a phone's clock can be wrong. */
export type OfferState = { submission: Submission; expired: boolean };

function toState(submission: Submission, now: Date): OfferState {
  return { submission, expired: isOfferExpired(submission.offer, now) };
}

/**
 * The offer for an assessed device. The first request makes it. When there is no usable price,
 * the submission comes back Under review and without an offer.
 */
export function getOffer(submissionId: string): Promise<Result<OfferState, OfferError>> {
  return withSubmission(submissionId, ({ submission, now }) => {
    if (takeOfferProblem('noConnection')) return fail('network');
    const found = findOrMakeOffer(submission, now);
    return found ? succeed(toState(found, now)) : fail('notAllowed');
  });
}

/** Replaces an expired offer. An offer that is still open stays as it is. */
export function getNewOffer(submissionId: string): Promise<Result<OfferState, OfferError>> {
  return withSubmission(submissionId, ({ submission, now }) => {
    if (takeOfferProblem('noConnection')) return fail('network');
    return succeed(toState(renewOffer(submission, now), now));
  });
}

/** Accepting the same offer again is safe. The ID makes sure it is the offer the user saw. */
export function acceptOffer(
  submissionId: string,
  offerId: string,
): Promise<Result<Submission, OfferError | 'offerExpired'>> {
  return withSubmission(submissionId, ({ submission, now }) => {
    if (takeOfferProblem('noConnection')) return fail('network');
    const current = takeOfferProblem('expiresOnAccept') ? expireOffer(submission, now) : submission;
    const accepted = setAccepted(current, offerId, now);
    return typeof accepted === 'string' ? fail(accepted) : succeed(accepted);
  });
}

export function declineOffer(
  submissionId: string,
  offerId: string,
  reason?: string,
): Promise<Result<Submission, OfferError>> {
  return withSubmission(submissionId, ({ submission, now }) => {
    if (takeOfferProblem('noConnection')) return fail('network');
    const declined = setDeclined(submission, offerId, reason, now);
    return declined ? succeed(declined) : fail('notAllowed');
  });
}

/** For a received offer that does not add up. A person works out the price instead. */
export function reportWrongOffer(submissionId: string): Promise<Result<Submission, OfferError>> {
  return withSubmission(submissionId, ({ submission, now }) =>
    submission.status === 'submitted' || submission.status === 'underReview'
      ? succeed(sendForPrice(submission, now))
      : fail('notAllowed'),
  );
}

/**
 * Approves or declines a revised offer. Only the first answer counts: a second one returns what was
 * saved. Approving does not verify the device, which happens when the agent confirms the handover.
 */
export function answerRevisedOffer(
  submissionId: string,
  revisedOfferId: string,
  answer: RevisedAnswer,
): Promise<Result<Submission, OfferError>> {
  return withSubmission(submissionId, ({ submission, now }) => {
    if (takeUpdateProblem('noConnection')) return fail('network');
    const answered = setAnswer(submission, revisedOfferId, answer, now);
    return answered ? succeed(answered) : fail('notAllowed');
  });
}
