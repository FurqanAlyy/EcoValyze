import { useCallback, useEffect, useSyncExternalStore } from 'react';

import type { IsoDateTime } from '@/types/submission';
import { getServerNow, type ServerClock } from '@/utils/serverClock';

/** The server's time in milliseconds, which changes every `step` milliseconds. */
export function useServerTime(clock: ServerClock, step = 250): number {
  const subscribe = useCallback((onChange: () => void) => {
    const timer = setInterval(onChange, 250);
    return () => clearInterval(timer);
  }, []);
  return useSyncExternalStore(subscribe, () => Math.floor(getServerNow(clock) / step) * step);
}

/** Loads again at a moment of the server, such as the next price drop. */
export function useReloadAt(
  clock: ServerClock | undefined,
  at: IsoDateTime | undefined,
  reload: () => void,
): void {
  useEffect(() => {
    if (!clock || !at) return;
    const left = new Date(at).getTime() - getServerNow(clock);
    // Not at once when the moment has just passed, so a difference of a moment cannot ask nonstop.
    const timer = setTimeout(reload, Math.max(250, Math.ceil(left)));
    return () => clearTimeout(timer);
  }, [clock, at, reload]);
}
