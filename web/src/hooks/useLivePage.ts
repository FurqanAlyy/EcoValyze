import { useCallback, useEffect, useState } from 'react';

import type { ServerMoment } from '@/types/auction';
import type { Result } from '@/types/result';
import { withClock, type ServerClock } from '@/utils/serverClock';

import { useIsOnline, useReloadOnReturn } from './useConnection';
import { useLiveData } from './useLiveData';
import { useReloadAt } from './useServerTime';

/** While the server is out of reach, it is asked again after this. */
const retryAfter = 5000;

/**
 * For a page that must follow the server, such as an auction or an invoice. It loads again at the
 * next change, when the tab becomes active, after reconnecting and after a change in another tab.
 * What was known stays on the page while the connection is lost. Pass a function from `useCallback`.
 */
export function useLivePage<Data extends ServerMoment, Failure extends string>(
  request: () => Promise<Result<Data, Failure | 'network'>>,
) {
  const { lastResult, reload } = useLiveData<Data & { clock: ServerClock }, Failure>(
    useCallback(() => withClock(request()), [request]),
  );
  const [data, setData] = useState<Data & { clock: ServerClock }>();
  if (lastResult?.ok && lastResult.data !== data) setData(lastResult.data);

  const isOnline = useIsOnline();
  const failed = lastResult?.ok === false;
  const isConnected = isOnline && !failed;
  useReloadOnReturn(reload);
  useReloadAt(data?.clock, isConnected ? data?.nextChangeAt : undefined, reload);
  useEffect(() => {
    if (!failed) return;
    const timer = setInterval(reload, retryAfter);
    return () => clearInterval(timer);
  }, [failed, reload]);

  return { data, error: lastResult?.ok === false ? lastResult.error : undefined, isConnected, reload };
}
