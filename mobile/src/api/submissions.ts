// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { BankAccount } from '@/types/bankAccount';
import type { Result } from '@/types/result';
import type {
  ListedSubmission,
  NewSubmission,
  PhotoReplacement,
  PhotoType,
  Submission,
} from '@/types/submission';
import { isOfferExpired } from '@/utils/offers';

import { setPhotos, updateAssessments } from './mock/assessments';
import { takeNextUpload, takeUpdateProblem } from './mock/options';
import { withSubmission } from './mock/request';
import { applyNextReview } from './mock/reviews';
import { fail, getCurrentAccount, mockDelay, succeed } from './mock/server';
import {
  addSubmission,
  findSubmission,
  findSubmissionsOf,
  shouldFailFirstLoad,
} from './mock/submissions';

export type GetSubmissionsError = 'invalidSession' | 'network';

/** Every submission of the logged-in user, and of no one else. */
export async function getSubmissions(): Promise<
  Result<ListedSubmission[], GetSubmissionsError>
> {
  await mockDelay();
  const account = await getCurrentAccount();
  if (!account) return fail('invalidSession');
  if (shouldFailFirstLoad(account.id)) return fail('network');
  const now = new Date();
  updateAssessments(now);
  applyNextReview(account.id, now);
  return succeed(
    findSubmissionsOf(account.id, now).map((submission) => ({
      ...submission,
      offerExpired: isOfferExpired(submission.offer, now),
    })),
  );
}

/** One submission of the logged-in user. */
export function getSubmission(
  id: string,
): Promise<Result<Submission, GetSubmissionsError | 'notFound'>> {
  return withSubmission(id, ({ submission }) => succeed(submission));
}

export type SubmissionDetails = {
  submission: Submission;
  /** Where the payment goes. Null when the user has not added an account. */
  bankAccount: BankAccount | null;
};

/** For the details and the revised offer. */
export function getSubmissionDetails(
  id: string,
): Promise<Result<SubmissionDetails, GetSubmissionsError | 'notFound'>> {
  return withSubmission(id, ({ account, submission: found, now }) => {
    applyNextReview(account.id, now);
    const submission = findSubmission(account.id, id, now) ?? found;
    const bankAccount = account.bankAccount ?? null;
    const { revisedOffer } = submission;
    if (revisedOffer?.decision === 'pending' && takeUpdateProblem('wrongPrice')) {
      const wrong = { ...revisedOffer, amount: revisedOffer.amount + 1 };
      return succeed({ submission: { ...submission, revisedOffer: wrong }, bankAccount });
    }
    return succeed({ submission, bankAccount });
  });
}

export type CreateSubmissionResult =
  | Result<{ id: string }, 'invalidSession' | 'network'>
  /** One photo must be replaced. Nothing was created. */
  | { ok: false; error: 'blurryPhoto'; photoType: PhotoType };

/**
 * Uploads the photos and creates the submission. Sending the same draft again is safe: it returns
 * the submission that already exists.
 */
export async function createSubmission(input: NewSubmission): Promise<CreateSubmissionResult> {
  await mockDelay();
  const account = await getCurrentAccount();
  if (!account) return fail('invalidSession');
  // The mock never looks at the photos. The AI service will check for blur.
  const outcome = takeNextUpload();
  if (outcome === 'blurry') return { ok: false, error: 'blurryPhoto', photoType: 'sides' };
  if (outcome === 'fails') return fail('network');
  const { id } = addSubmission(account.id, input, new Date());
  return outcome === 'replyLost' ? fail('network') : succeed({ id });
}

export type ReplacePhotosResult =
  | CreateSubmissionResult
  /** The submission has moved on, so its photos can no longer be changed. */
  | { ok: false; error: 'notAllowed' | 'notFound' };

/**
 * Replaces the photos of a submission, which keeps its reference. The old assessment is cleared.
 * While a device is under review, it works only after we asked for new photos.
 * Sending the same replacement again is safe.
 */
export async function replacePhotos(input: PhotoReplacement): Promise<ReplacePhotosResult> {
  await mockDelay();
  const account = await getCurrentAccount();
  if (!account) return fail('invalidSession');
  const now = new Date();
  updateAssessments(now);
  const submission = findSubmission(account.id, input.submissionId, now);
  if (!submission) return fail('notFound');
  const outcome = takeNextUpload();
  if (outcome === 'blurry') return { ok: false, error: 'blurryPhoto', photoType: 'sides' };
  if (outcome === 'fails') return fail('network');
  if (!setPhotos(submission, input, now)) return fail('notAllowed');
  return outcome === 'replyLost' ? fail('network') : succeed({ id: submission.id });
}
