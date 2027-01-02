// Mock only. Stands in for the admin, who can ask for new photos or refuse a device. The admin app
// writes the reason. Sending an offer is `completeReview` in `offers.ts`.
import type { Submission } from '@/types/submission';
import { getModelName, getSubmissionName } from '@/utils/submissions';

import { findModels } from './models';
import { completeReview } from './offers';
import { takeReviewOutcome } from './options';
import { findSubmissionsOf, saveSubmission } from './submissions';

/** The sample reasons of the admin design. */
const photosReason = 'The photos are blurred. Please take them again in good light.';
const declineReason = 'We do not buy this model yet.';

function isWaitingForReview({ status, offer }: Submission): boolean {
  return status === 'underReview' && offer === undefined;
}

/** The status stays Under review. Asking again while a request is open changes nothing. */
export function requestPhotos(submission: Submission, reason: string, now: Date): Submission {
  if (!isWaitingForReview(submission) || submission.photoRequest) return submission;
  const at = now.toISOString();
  return saveSubmission({ ...submission, photoRequest: { reason, at }, updatedAt: at });
}

/** The device stays with the customer. */
export function refuseDevice(submission: Submission, reason: string, now: Date): Submission {
  if (!isWaitingForReview(submission)) return submission;
  const at = now.toISOString();
  return saveSubmission({
    ...submission,
    status: 'declined',
    photoRequest: undefined,
    declined: { at, reason, offer: 'none' },
    updatedAt: at,
    statusHistory: [...submission.statusHistory, { status: 'declined', at }],
  });
}

/** After a visit with a different model, the admin confirms another one than the customer's. */
function sendSampleOffer(submission: Submission, now: Date): void {
  const { assessment, device, reviewReason } = submission;
  const name = getSubmissionName(submission);
  const models = findModels(device.category);
  const model =
    reviewReason === 'differentModel'
      ? models.find((item) => getModelName(item) !== name)
      : models.find((item) => getModelName(item) === name);
  completeReview(
    submission,
    {
      model: model ?? models[0],
      visibleDamage: assessment?.visibleDamage ?? [],
      undamagedParts: assessment?.undamagedParts ?? [],
    },
    now,
  );
}

/** Does what was chosen on the Test options screen to the newest device that waits for review. */
export function applyNextReview(accountId: string, now: Date): void {
  const [newest] = findSubmissionsOf(accountId, now)
    .filter((submission) => isWaitingForReview(submission) && !submission.photoRequest)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  if (!newest) return;
  if (takeReviewOutcome('sendsOffer')) sendSampleOffer(newest, now);
  else if (takeReviewOutcome('asksForPhotos')) requestPhotos(newest, photosReason, now);
  else if (takeReviewOutcome('noOffer')) refuseDevice(newest, declineReason, now);
}
