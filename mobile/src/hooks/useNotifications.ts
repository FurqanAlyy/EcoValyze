import { router } from 'expo-router';
import { useState } from 'react';

import {
  getNotifications,
  markAllAsRead,
  openNotification,
  type NotificationError,
} from '@/api/notifications';
import { useAuth } from '@/auth/AuthProvider';
import { openSubmission } from '@/sell/navigation';
import type { Result } from '@/types/result';
import { messages } from '@/utils/messages';

import { useRequest } from './useRequest';
import { useScreenData } from './useScreenData';

export function useNotifications() {
  const { logOut } = useAuth();
  const { run } = useRequest();
  const screen = useScreenData(getNotifications);
  const { content, load, setData } = screen;
  const [error, setError] = useState<string>();

  async function send<Data>(
    request: () => Promise<Result<Data, NotificationError | 'notFound'>>,
    onSuccess: (data: Data) => void,
  ) {
    setError(undefined);
    await run(request, async (result) => {
      if (result.ok) onSuccess(result.data);
      else if (result.error === 'invalidSession') await logOut();
      else if (result.error === 'network') setError(messages.noConnection);
      else await load();
    });
  }

  function showAsRead(isRead: (id: string) => boolean) {
    if (content.status !== 'ready') return;
    const { items, today } = content.data;
    setData({
      today,
      items: items.map((item) => (isRead(item.id) ? { ...item, read: true } : item)),
    });
  }

  return {
    ...screen,
    error,
    /** Opens the screen for what the submission is now, which can differ from the text. */
    open: (id: string) =>
      send(
        () => openNotification(id),
        (submission) => {
          showAsRead((item) => item === id);
          if (submission) openSubmission(submission, 'home');
          else router.push('/(consumer)/(tabs)/(home)/payout');
        },
      ),
    readAll: () => send(markAllAsRead, () => showAsRead(() => true)),
  };
}
