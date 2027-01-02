// The same as mobile/src/hooks/useRequest.ts. Both must stay the same: change them together.
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Runs one request at a time. Repeat calls are ignored while it is running, and the result is
 * dropped if the user has left the screen.
 */
export function useRequest() {
  const [loading, setLoading] = useState(false);
  const running = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(
    async <T>(request: () => Promise<T>, onResult: (result: T) => void | Promise<void>) => {
      if (running.current) return;
      running.current = true;
      setLoading(true);
      try {
        const result = await request();
        if (mounted.current) await onResult(result);
      } finally {
        running.current = false;
        if (mounted.current) setLoading(false);
      }
    },
    [],
  );

  return { loading, run };
}
