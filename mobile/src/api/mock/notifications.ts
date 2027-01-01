// Mock only. The real server writes a notification when something happens. Here they are made from
// the saved submission each time it changes, and the ones that exist keep their text.
import type { AppNotification } from '@/types/notification';
import type { DeviceCategory, Submission } from '@/types/submission';
import { formatPkr } from '@/utils/formatPkr';
import { addsUp, revisedAddsUp } from '@/utils/offers';
import { formatWeekday } from '@/utils/pakistanTime';
import { deviceWords, getAgreedPrice, getSubmissionName } from '@/utils/submissions';

type Draft = Pick<AppNotification, 'title' | 'text' | 'at'> & {
  /** One notification for each key, such as one for each pickup time. */
  key: string;
  /** What customers did themselves is not news to them. */
  read?: boolean;
};

let notifications: AppNotification[] = [];

/** Used by tests. */
export function resetMockNotifications(): void {
  notifications = [];
}

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const preparations: Record<DeviceCategory, string> = {
  smartphone: 'Back up your files, sign out of your accounts and remove your SIM',
  tablet:
    'Back up your files, sign out of your accounts and remove the SIM and memory card, if it has them,',
  laptop: 'Back up your files and sign out of your accounts',
};

/** Never add the address, a phone number, the agent's free text or more than 4 account digits. */
function writeDrafts(submission: Submission): Draft[] {
  const { offer, pickup, revisedOffer, payment, cancelled, review, statusHistory } = submission;
  const name = getSubmissionName(submission);
  const device = deviceWords[submission.device.category];
  const drafts: Draft[] = [];
  const findTime = (status: Submission['status']) =>
    statusHistory.find((step) => step.status === status)?.at;

  if (offer && addsUp(offer)) {
    drafts.push({
      key: `offer-${offer.id}`,
      title: `Offer ready: ${formatPkr(offer.amount)}`,
      text: `See how we valued your ${name}.`,
      at: offer.createdAt,
      // Without a review, the customer was looking at the offer when it was made.
      read: !review,
    });
  }
  const scheduledAt = pickup?.changedAt ?? findTime('pickupScheduled');
  if (pickup && scheduledAt) {
    const key = `${pickup.date}-${pickup.timeWindow}`;
    const who = pickup.agentName ?? 'We';
    const time = pickup.timeWindow.replace('–', ' to ');
    drafts.push({
      key: `pickup-${key}`,
      title: pickup.changedAt ? 'Pickup time changed' : 'Pickup scheduled',
      text: `${who} will collect your ${name} on ${formatWeekday(pickup.date)}, ${time}.`,
      at: scheduledAt,
      read: true,
    });
    const weekday = weekdays[new Date(pickup.date).getUTCDay()];
    drafts.push({
      key: `prepare-${pickup.date}`,
      title: `Get your ${device} ready`,
      text: `${preparations[submission.device.category]} before ${weekday}.`,
      at: scheduledAt,
    });
  }
  if (revisedOffer) {
    drafts.push({
      key: `revised-${revisedOffer.id}`,
      title: revisedAddsUp(offer, revisedOffer)
        ? `Revised offer: ${formatPkr(revisedOffer.amount)}`
        : 'Revised offer',
      text: `The agent found ${revisedOffer.finding} on your ${name}. Approve or decline it.`,
      at: revisedOffer.sentAt,
    });
  }
  const verifiedAt = findTime('deviceVerified');
  const price = getAgreedPrice(submission);
  if (verifiedAt && price !== undefined) {
    drafts.push({
      key: 'verified',
      title: 'Device verified',
      text: revisedOffer
        ? `The agent checked your ${name}. Agreed price: ${formatPkr(price)}.`
        : `Your ${name} matched its photos. Price unchanged.`,
      at: verifiedAt,
    });
  }
  if (payment) {
    drafts.push({
      key: 'paid',
      title: `${formatPkr(payment.amount)} sent`,
      text: `${name}, bank transfer to account ending ${payment.accountLast4}.`,
      at: payment.paidAt,
    });
  }
  if (cancelled) {
    drafts.push({
      key: 'cancelled',
      title: 'Pickup cancelled',
      text: `You keep your ${name}. There is no charge.`,
      at: cancelled.at,
      read: true,
    });
  }
  return drafts;
}

/**
 * Adds what is new since the last time. For sample submissions, only what still waits for an
 * answer starts as unread.
 */
export function recordNotifications(submission: Submission, isSample = false): void {
  const { status, revisedOffer, review } = submission;
  const waits = (key: string) =>
    key.startsWith('revised-')
      ? status === 'pickupScheduled' && revisedOffer?.decision === 'pending'
      : key.startsWith('offer-') && status === 'underReview' && review !== undefined;
  for (const { key, read = false, ...draft } of writeDrafts(submission)) {
    const id = `${submission.id}-${key}`;
    if (notifications.some((notification) => notification.id === id)) continue;
    notifications.push({
      ...draft,
      id,
      submissionId: submission.id,
      read: isSample ? !waits(key) : read,
    });
  }
}

/** Newest first. What was added later comes first when the times are equal. */
export function findNotifications(submissions: Submission[]): AppNotification[] {
  const ids = new Set(submissions.map(({ id }) => id));
  return notifications
    .filter(({ submissionId }) => ids.has(submissionId))
    .reverse()
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

export function setRead(ids: string[]): void {
  notifications = notifications.map((notification) =>
    ids.includes(notification.id) ? { ...notification, read: true } : notification,
  );
}
