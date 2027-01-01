// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { Result } from '@/types/result';
import type { DeviceCategory, DeviceModel, Pkr, Submission } from '@/types/submission';

import {
  hasModel,
  requestReview,
  setModel,
  startCheck,
  takeLostReply,
} from './mock/assessments';
import { findModels } from './mock/models';
import { getOpenAmount } from './mock/offers';
import { withSubmission } from './mock/request';
import { fail, getCurrentAccount, mockDelay, succeed } from './mock/server';

/** `notAllowed`: the submission has moved on, so this can no longer be changed. */
export type AssessmentError = 'invalidSession' | 'network' | 'notFound' | 'notAllowed';

/** Every call returns the whole submission as the server has it now. */
export type AssessmentResult = Result<Submission, AssessmentError>;

/** A change that would cancel an open offer. Nothing was changed: ask the customer first. */
export type OfferWarning = { ok: false; error: 'hasOffer'; amount: Pkr };
export type ChangeResult = AssessmentResult | OfferWarning;

/** Set to true after the customer agreed to lose the open offer. */
type ChangeOptions = { cancelOffer: boolean };

/** Starts the check, or returns the one that exists. Only a failed check is started again. */
export function startAssessment(submissionId: string): Promise<AssessmentResult> {
  return withSubmission(submissionId, ({ account, submission, now }) =>
    toResult(startCheck(account.id, submission, now)),
  );
}

/** The app calls this regularly while the check runs. */
export function getAssessmentProgress(submissionId: string): Promise<AssessmentResult> {
  return withSubmission(submissionId, ({ submission }) =>
    takeLostReply(submissionId) ? fail('network') : succeed(submission),
  );
}

export function chooseModel(
  submissionId: string,
  modelId: string,
  { cancelOffer }: ChangeOptions = { cancelOffer: false },
): Promise<ChangeResult> {
  return withSubmission(submissionId, ({ submission, now }) => {
    const warning = hasModel(submission, modelId) ? undefined : getWarning(submission, now);
    return warning && !cancelOffer ? warning : toResult(setModel(submission, modelId, now));
  });
}

export function requestManualReview(
  submissionId: string,
  { cancelOffer }: ChangeOptions = { cancelOffer: false },
): Promise<ChangeResult> {
  return withSubmission(submissionId, ({ submission, now }) => {
    const warning = getWarning(submission, now);
    return warning && !cancelOffer ? warning : toResult(requestReview(submission, now));
  });
}

/** Every model of one device type. */
export async function getModels(
  category: DeviceCategory,
): Promise<Result<DeviceModel[], 'invalidSession' | 'network'>> {
  await mockDelay();
  return (await getCurrentAccount()) ? succeed(findModels(category)) : fail('invalidSession');
}

function getWarning(submission: Submission, now: Date): OfferWarning | undefined {
  const amount = submission.status === 'submitted' ? getOpenAmount(submission, now) : undefined;
  return amount === undefined ? undefined : { ok: false, error: 'hasOffer', amount };
}

/** Mock only. Undefined means that the change was refused. */
function toResult(submission: Submission | undefined): AssessmentResult {
  return submission ? succeed(submission) : fail('notAllowed');
}
