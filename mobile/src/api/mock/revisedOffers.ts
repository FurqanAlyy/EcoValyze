// Mock only. Saves the customer's one answer to a revised offer.
import type { RevisedOffer, Submission } from '@/types/submission';
import { revisedAddsUp } from '@/utils/offers';
import { isWaitingForApproval } from '@/utils/submissions';

import { saveSubmission } from './submissions';

export type RevisedAnswer = { decision: 'approved' } | { decision: 'declined'; reason?: string };

/** The first answer counts. Later ones return the submission unchanged. */
export function setAnswer(
  submission: Submission,
  revisedOfferId: string,
  answer: RevisedAnswer,
  now: Date,
): Submission | undefined {
  const { revisedOffer, offer } = submission;
  if (revisedOffer?.id !== revisedOfferId) return undefined;
  if (revisedOffer.decision !== 'pending') return submission;
  if (!isWaitingForApproval(submission) || !revisedAddsUp(offer, revisedOffer)) return undefined;
  const at = now.toISOString();
  const answered: RevisedOffer = { ...revisedOffer, decision: answer.decision, answeredAt: at };
  // The status becomes Device verified only when the agent confirms the handover.
  if (answer.decision === 'approved') {
    return saveSubmission({ ...submission, revisedOffer: answered, updatedAt: at });
  }
  return saveSubmission({
    ...submission,
    status: 'declined',
    revisedOffer: answered,
    declined: { at, reason: answer.reason, offer: 'revised' },
    updatedAt: at,
    statusHistory: [...submission.statusHistory, { status: 'declined', at }],
  });
}

/** One revised offer for each pickup. The pickup stays scheduled until the handover. */
export function addRevisedOffer(
  submission: Submission,
  revisedOffer: Omit<RevisedOffer, 'decision' | 'sentAt'>,
  now: Date,
): Submission {
  const at = now.toISOString();
  return saveSubmission({
    ...submission,
    revisedOffer: { ...revisedOffer, decision: 'pending', sentAt: at },
    updatedAt: at,
  });
}
