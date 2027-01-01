import type { TimelineItem } from '@/components/Timeline';
import type { BankAccount } from '@/types/bankAccount';
import {
  submissionStatusLabels,
  type Pickup,
  type Submission,
  type SubmissionStatus,
} from '@/types/submission';

import { formatPkr } from './formatPkr';
import { formatDay, formatTime, formatWeekday } from './pakistanTime';
import { getAgreedPrice, isActive } from './submissions';

/** Such as "Sat 2 Jan, 11 am–1 pm". */
export function formatPickup({ date, timeWindow }: Pickup): string {
  return `${formatWeekday(date)}, ${timeWindow}`;
}

/** The steps of a finished submission with their dates, from the saved history. */
function getFinishedSteps({ statusHistory, offer, declined }: Submission): TimelineItem[] {
  const steps = statusHistory.map(({ status, at }) => ({ title: getTitle(status), at }));
  // As in the design, the offer is a step of its own only when it was declined.
  if (declined?.offer === 'first' && offer) {
    steps.splice(-1, 0, { title: 'Offer made', at: offer.createdAt });
  }
  return steps.map(({ title, at }) => ({ title, caption: formatDay(at), state: 'done' }));

  function getTitle(status: SubmissionStatus): string {
    if (status === 'cancelled') return 'Pickup cancelled';
    if (status !== 'declined') return submissionStatusLabels[status];
    return declined?.offer === 'revised' ? 'Revised offer declined' : 'Offer declined';
  }
}

const laterSteps = ['offerAccepted', 'pickupScheduled', 'deviceVerified', 'paid'] as const;

/** What happened, what happens now and what comes next. */
function getActiveSteps(submission: Submission, account: BankAccount | null): TimelineItem[] {
  const { status, statusHistory, offer, revisedOffer, pickup } = submission;
  const reached = statusHistory.map((step) => step.status);
  const checking = pickup?.verificationStartedAt !== undefined || revisedOffer !== undefined;
  // A handover that has started, or a payment that is on its way, is the current step.
  const current: SubmissionStatus =
    status === 'deviceVerified'
      ? 'paid'
      : status === 'pickupScheduled' && checking
        ? 'deviceVerified'
        : status;

  function getCaption(step: SubmissionStatus, at?: string): string | undefined {
    const time = at && `${formatDay(at)}, ${formatTime(at)}`;
    switch (step) {
      case 'underReview':
        return current === step ? 'A person is checking your photos' : time;
      case 'offerAccepted':
        return time && offer ? `${time}, ${formatPkr(offer.amount)}` : time;
      case 'pickupScheduled': {
        if (!pickup) return time;
        const agent = pickup.agentName ? `. Agent: ${pickup.agentName}` : '';
        return `${formatPickup(pickup)}${agent}`;
      }
      case 'deviceVerified': {
        const price = getAgreedPrice(submission);
        if (time) return price === undefined ? time : `${time}, ${formatPkr(price)}`;
        if (revisedOffer?.decision === 'pending') return 'Waiting for your decision';
        if (revisedOffer?.decision === 'approved') {
          return 'Revised offer approved. The agent collects your device next.';
        }
        return checking
          ? 'The agent is checking your device'
          : 'The agent checks the device in front of you';
      }
      case 'paid':
        return account ? `Bank transfer to account ending ${account.last4}` : 'Bank transfer';
      default:
        return time;
    }
  }

  return [
    ...statusHistory.map(({ status: step, at }) => ({
      title: submissionStatusLabels[step],
      caption: getCaption(step, at),
      state: step === current ? ('current' as const) : ('done' as const),
    })),
    ...laterSteps
      .filter((step) => !reached.includes(step))
      .map((step) => ({
        title: submissionStatusLabels[step],
        caption: getCaption(step),
        state: step === current ? ('current' as const) : ('upcoming' as const),
      })),
  ];
}

export function getTimeline(submission: Submission, account: BankAccount | null): TimelineItem[] {
  return isActive(submission) ? getActiveSteps(submission, account) : getFinishedSteps(submission);
}
