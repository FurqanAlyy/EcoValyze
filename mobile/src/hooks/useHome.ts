import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { getUnreadCount } from '@/api/notifications';
import { getSubmissions } from '@/api/submissions';
import { useAuth } from '@/auth/AuthProvider';
import type { ListedSubmission } from '@/types/submission';

import { useRequest } from './useRequest';

type HomeContent =
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'ready';
      submissions: ListedSubmission[];
      /** True when the list is from an earlier load because the last one failed. */
      refreshFailed: boolean;
    };

/** Loads Home when it opens and again each time the user returns to it. */
export function useHome() {
  const { logOut } = useAuth();
  const { run } = useRequest();
  const [content, setContent] = useState<HomeContent>({ status: 'loading' });
  const [unreadCount, setUnreadCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  /** Used only for the greeting, so it moves on with each load. */
  const [now, setNow] = useState(() => new Date());

  const load = useCallback(
    () =>
      run(
        () => Promise.all([getSubmissions(), getUnreadCount()]),
        async ([submissions, unread]) => {
          setNow(new Date());
          // Without a new count, the bell keeps the last one.
          if (unread.ok) setUnreadCount(unread.data);
          if (submissions.ok) {
            setContent({ status: 'ready', submissions: submissions.data, refreshFailed: false });
          } else if (submissions.error === 'invalidSession') {
            await logOut();
          } else {
            setContent((current) =>
              current.status === 'ready' ? { ...current, refreshFailed: true } : { status: 'error' },
            );
          }
        },
      ),
    [run, logOut],
  );

  // Not useFocusEffect: in Expo Router 58 it does not run when logging in is what opens Home.
  const isFocused = useIsFocused();
  useEffect(() => {
    if (isFocused) load();
  }, [isFocused, load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  return { content, unreadCount, now, refreshing, load, refresh };
}
