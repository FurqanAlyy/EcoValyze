import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import { goHome } from '@/sell/navigation';
import type { Result } from '@/types/result';

import { useRequest } from './useRequest';

type ScreenContent<Data> =
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'ready';
      data: Data;
      /** True when the data is from an earlier load because the last one failed. */
      refreshFailed: boolean;
    };

/**
 * Loads a screen when it opens and again each time the user returns to it. The request must be
 * the same function on every render, and so must `onNotFound`.
 */
export function useScreenData<Data>(
  request: () => Promise<Result<Data, 'invalidSession' | 'network' | 'notFound'>>,
  onNotFound: () => void = goHome,
) {
  const { logOut } = useAuth();
  const { run } = useRequest();
  const [content, setContent] = useState<ScreenContent<Data>>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    () =>
      run(request, async (result) => {
        if (result.ok) setContent({ status: 'ready', data: result.data, refreshFailed: false });
        else if (result.error === 'invalidSession') await logOut();
        else if (result.error === 'notFound') onNotFound();
        else {
          setContent((current) =>
            current.status === 'ready' ? { ...current, refreshFailed: true } : { status: 'error' },
          );
        }
      }),
    [run, request, logOut, onNotFound],
  );

  // Not useFocusEffect, for the reason given in useHome.
  const isFocused = useIsFocused();
  useEffect(() => {
    if (isFocused) load();
  }, [isFocused, load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const setData = useCallback(
    (data: Data) => setContent({ status: 'ready', data, refreshFailed: false }),
    [],
  );
  return { content, load, refresh, refreshing, setData };
}
