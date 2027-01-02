import { useCallback, useEffect, useState } from 'react';

import type { Result } from '@/types/result';

type Request<Data, Failure extends string> = () => Promise<Result<Data, Failure | 'network'>>;
type Answer<Data, Failure extends string> = {
  request: Request<Data, Failure>;
  attempt: number;
  result: Result<Data, Failure | 'network'>;
};

/**
 * Loads data for a screen, and again when the request changes. An answer that arrives after a newer
 * request was sent is ignored. Pass a function from `useCallback`.
 */
export function useApiData<Data, Failure extends string>(request: Request<Data, Failure>) {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer<Data, Failure>>();

  useEffect(() => {
    let isLatest = true;
    const finish = (result: Result<Data, Failure | 'network'>) => {
      if (isLatest) setAnswer({ request, attempt, result });
    };
    request().then(finish, () => finish({ ok: false, error: 'network' }));
    return () => {
      isLatest = false;
    };
  }, [request, attempt]);

  const isCurrent = answer?.request === request && answer.attempt === attempt;
  return {
    /** Undefined while loading. */
    result: isCurrent ? answer.result : undefined,
    /** The last answer, also while a newer one is loading. */
    lastResult: answer?.result,
    loading: !isCurrent,
    /** The same request is sent again. What is shown is still right, so the page need not dim. */
    refreshing: !isCurrent && answer?.request === request,
    reload: useCallback(() => setAttempt((count) => count + 1), []),
  };
}
