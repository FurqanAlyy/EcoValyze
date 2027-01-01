// Mock only. The real server writes a notification when something happens. Here they are made from
// the saved submission each time it changes, and the ones that exist keep their text.
import type { BankAccount } from '@/types/bankAccount';
import type { AppNotification } from '@/types/notification';
import type { NotificationGroup } from '@/types/profile';
import type { DeviceCategory, Submission } from '@/types/submission';
import { formatPkr } from '@/utils/formatPkr';
import { addsUp, revisedAddsUp } from '@/utils/offers';
import { formatWeekday } from '@/utils/pakistanTime';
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
      text: `The agent found ${revisedOffer.finding} on your ${name}. Approve or decline it.`,
      at: revisedOffer.sentAt,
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
    drafts.push({
      key: 'cancelled',
      group: 'pickups',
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
export function recordNotifications(
  submission: Submission,
  { isSample = false, turnedOff = [] }: { isSample?: boolean; turnedOff?: NotificationGroup[] } = {},
): void {
  const { status, revisedOffer, review } = submission;
  const waits = (key: string) =>
    key.startsWith('revised-')
      ? status === 'pickupScheduled' && revisedOffer?.decision === 'pending'
      : key.startsWith('offer-') && status === 'underReview' && review !== undefined;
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
