// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { NotificationList } from '@/types/notification';
import type { Result } from '@/types/result';
import type { Submission } from '@/types/submission';
import { toIsoDate } from '@/utils/pakistanTime';

import { findNotifications, setRead } from './mock/notifications';
import { takeUpdateProblem } from './mock/options';
import { withAccount } from './mock/request';
import { applyNextReview } from './mock/reviews';
import { fail, succeed } from './mock/server';
import { findSubmission, findSubmissionsOf } from './mock/submissions';

export type NotificationError = 'invalidSession' | 'network';

/** How many notifications the logged-in user has not read. */
export function getUnreadCount(): Promise<Result<number, NotificationError>> {
  return withAccount(({ account, now }) => {
    // Home asks for this together with the submissions, so the bell must already know.
    applyNextReview(account.id, now);
    const items = findNotifications(account.id, findSubmissionsOf(account.id, now));
    return succeed(items.filter(({ read }) => !read).length);
  });
}

/** Every notification of the logged-in user, and of no one else. */
export function getNotifications(): Promise<Result<NotificationList, NotificationError>> {
  return withAccount(({ account, now }) =>
    succeed({
      items: findNotifications(account.id, findSubmissionsOf(account.id, now)),
      today: toIsoDate(now),
    }),
  );
}

/**
 * Marks it as read and returns its submission as it is now, which may have moved on. Null when it
 * is about the user's bank account.
 */
export function openNotification(
  id: string,
): Promise<Result<Submission | null, NotificationError | 'notFound'>> {
  return withAccount(({ account, now }) => {
    if (takeUpdateProblem('noConnection')) return fail('network');
    const own = findNotifications(account.id, findSubmissionsOf(account.id, now));
    const notification = own.find((item) => item.id === id);
    if (!notification) return fail('notFound');
    const { submissionId } = notification;
    const submission = submissionId ? findSubmission(account.id, submissionId, now) : null;
    if (submission === undefined) return fail('notFound');
    setRead([id]);
    return succeed(submission);
  });
}

export function markAllAsRead(): Promise<Result<null, NotificationError>> {
  return withAccount(({ account, now }) => {
    if (takeUpdateProblem('noConnection')) return fail('network');
    setRead(findNotifications(account.id, findSubmissionsOf(account.id, now)).map(({ id }) => id));
    return succeed(null);
  });
}
