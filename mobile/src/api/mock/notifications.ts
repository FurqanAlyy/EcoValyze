// Mock only. The real server writes a notification when something happens. Here they are made from
// the saved submission each time it changes, and the ones that exist keep their text.
import type { BankAccount } from '@/types/bankAccount';
import type { AppNotification } from '@/types/notification';
import type { NotificationGroup } from '@/types/profile';
import type { DeviceCategory, Submission } from '@/types/submission';
import { formatPkr } from '@/utils/formatPkr';
import { addsUp, describeFindings, revisedAddsUp } from '@/utils/offers';
import { formatDateTime, formatWeekday } from '@/utils/pakistanTime';
import { deviceWords, getAgreedPrice, getSubmissionName } from '@/utils/submissions';

type Draft = Pick<AppNotification, 'title' | 'text' | 'at'> & {
  /** One notification for each key, such as one for each pickup time. */
  key: string;
  group: NotificationGroup;
  /** What customers did themselves is not news to them. */
  read?: boolean;
};

type SavedNotification = AppNotification & { accountId?: string };

let notifications: SavedNotification[] = [];
/** Turned off when they happened, so they do not appear later either. */
const skipped = new Set<string>();

/** Used by tests. */
export function resetMockNotifications(): void {
  notifications = [];
  skipped.clear();
}

/** They need an answer or protect the account, so nobody can turn them off. */
export const lockedGroups: readonly NotificationGroup[] = ['offers', 'account'];

/** Only the last 4 digits. It opens Payout details. */
export function recordAccountChange(accountId: string, account: BankAccount, now: Date): void {
  const count = notifications.filter((item) => item.accountId === accountId).length;
  notifications.push({
    id: `${accountId}-account-${count + 1}`,
    accountId,
    title: 'Bank account changed',
    text: `New payments go to ${account.bankName}, ending ${account.last4}. If this was not you, call support.`,
    at: now.toISOString(),
    read: false,
  });
}

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const preparations: Record<DeviceCategory, string> = {
  smartphone: 'Back up your files, sign out of your accounts and remove your SIM',
  tablet:
    'Back up your files, sign out of your accounts and remove the SIM and memory card, if it has them,',
  laptop: 'Back up your files and sign out of your accounts',
};

/** Never add the address, a phone number, the free text of an agent or admin or more than 4 account digits. */
function writeDrafts(submission: Submission): Draft[] {
  const { offer, pickup, revisedOffer, payment, cancelled, declined, photoRequest, review } =
    submission;
  const { statusHistory, reviewReason, closedVisit } = submission;
  const name = getSubmissionName(submission);
  const device = deviceWords[submission.device.category];
  const drafts: Draft[] = [];
  const findTime = (status: Submission['status']) =>
    // The last one, because a device can have a second pickup.
    statusHistory.filter((step) => step.status === status).pop()?.at;

  if (photoRequest) {
    drafts.push({
      key: `photos-${photoRequest.at}`,
      group: 'offers',
      title: 'New photos needed',
      text: `Open your ${name} to see why and retake the photos.`,
      at: photoRequest.at,
    });
  }
  const reviewedAt = findTime('underReview');
  const isSentBack = reviewReason === 'differentModel' || reviewReason === 'noValidPrice';
  if (isSentBack && reviewedAt) {
    drafts.push({
      key: `sent-back-${reviewedAt}`,
      group: 'offers',
      title: 'Offer and pickup cancelled',
      text: `${
        reviewReason === 'differentModel'
          ? `The agent found a different model, so your ${device} stays with you.`
          : `The agent could not make a new price, so your ${device} stays with you.`
      } We will check it and contact you here.`,
      at: reviewedAt,
    });
  }
  if (declined?.offer === 'none') {
    drafts.push({
      key: 'no-offer',
      group: 'offers',
      title: 'We cannot make an offer',
      text: `Open your ${name} to see why. You keep your ${device} and there is no charge.`,
      at: declined.at,
    });
  }
  if (offer && addsUp(offer)) {
    drafts.push({
      key: `offer-${offer.id}`,
      group: 'offers',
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
      group: 'pickups',
      title: pickup.changedAt ? 'Pickup time changed' : 'Pickup scheduled',
      text: `${who} will collect your ${name} on ${formatWeekday(pickup.date)}, ${time}.`,
      at: scheduledAt,
      read: true,
    });
    const weekday = weekdays[new Date(pickup.date).getUTCDay()];
    drafts.push({
      key: `prepare-${pickup.date}`,
      group: 'pickups',
      title: `Get your ${device} ready`,
      text: `${preparations[submission.device.category]} before ${weekday}.`,
      at: scheduledAt,
    });
  }
  if (revisedOffer) {
    drafts.push({
      key: `revised-${revisedOffer.id}`,
      group: 'offers',
      title: revisedAddsUp(offer, revisedOffer)
        ? `Revised offer: ${formatPkr(revisedOffer.amount)}`
        : 'Revised offer',
      text: `The agent found ${describeFindings(revisedOffer)} on your ${name}. Approve or decline it.`,
      at: revisedOffer.sentAt,
    });
  }
  if (closedVisit?.reason === 'noReply' && revisedOffer?.expiresAt) {
    drafts.push({
      key: `no-reply-${closedVisit.at}`,
      group: 'offers',
      title: 'Your answer is still needed',
      text: `The agent left your ${device} with you. Approve or decline ${formatPkr(revisedOffer.amount)} by ${formatDateTime(revisedOffer.expiresAt)}.`,
      at: closedVisit.at,
    });
  }
  if (closedVisit?.reason === 'notAvailable') {
    drafts.push({
      key: `not-available-${closedVisit.at}`,
      // It needs an answer, so it cannot be turned off.
      group: 'offers',
      title: 'Choose a new pickup time',
      text: `The agent could not reach you, so the pickup for your ${name} was closed. Your offer stays the same.`,
      at: closedVisit.at,
    });
  }
  const verifiedAt = findTime('deviceVerified');
  const price = getAgreedPrice(submission);
  if (verifiedAt && price !== undefined) {
    drafts.push({
      key: 'verified',
      group: 'pickups',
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
      group: 'payments',
      title: `${formatPkr(payment.amount)} sent`,
      text: `${name}, bank transfer to account ending ${payment.accountLast4}.`,
      at: payment.paidAt,
    });
  }
  if (cancelled) {
    const isExpired = cancelled.reason === 'offerExpired';
    drafts.push({
      key: 'cancelled',
      group: 'pickups',
      title: isExpired ? 'Revised offer expired' : 'Pickup cancelled',
      text: `You keep your ${name}. There is no charge.`,
      at: cancelled.at,
      read: !isExpired,
    });
  }
  return drafts;
}

/**
 * Adds what is new since the last time. For sample submissions, only what still waits for an
 * answer starts as unread.
 */
export function recordNotifications(
  submission: Submission,
  { isSample = false, turnedOff = [] }: { isSample?: boolean; turnedOff?: NotificationGroup[] } = {},
): void {
  const { status, revisedOffer, review } = submission;
  const waits = (key: string) =>
    key.startsWith('photos-') ||
    (key.startsWith('revised-') &&
      status === 'pickupScheduled' &&
      revisedOffer?.decision === 'pending') ||
    (key.startsWith('offer-') && status === 'underReview' && review !== undefined);
  for (const { key, group, read = false, ...draft } of writeDrafts(submission)) {
    const id = `${submission.id}-${key}`;
    if (skipped.has(id) || notifications.some((notification) => notification.id === id)) continue;
    if (turnedOff.includes(group) && !lockedGroups.includes(group)) {
      skipped.add(id);
      continue;
    }
    notifications.push({
      ...draft,
      id,
      submissionId: submission.id,
      read: isSample ? !waits(key) : read,
    });
  }
}

/** On a new day, a sample gets new dates. What was read stays read. */
export function renewSampleNotifications(submission: Submission): void {
  const isOwn = (item: SavedNotification) => item.submissionId === submission.id;
  const read = notifications.filter((item) => isOwn(item) && item.read).map(({ id }) => id);
  notifications = notifications.filter((item) => !isOwn(item));
  recordNotifications(submission, { isSample: true });
  setRead(read);
}

/** Newest first. What was added later comes first when the times are equal. */
export function findNotifications(
  accountId: string,
  submissions: Submission[],
): AppNotification[] {
  const ids = new Set(submissions.map(({ id }) => id));
  return notifications
    .filter(
      (item) =>
        item.accountId === accountId ||
        (item.submissionId !== undefined && ids.has(item.submissionId)),
    )
    .map(({ accountId: _owner, ...item }) => item)
    .reverse()
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

export function setRead(ids: string[]): void {
  notifications = notifications.map((notification) =>
    ids.includes(notification.id) ? { ...notification, read: true } : notification,
  );
}
