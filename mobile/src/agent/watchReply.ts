import { AppState } from 'react-native';

import { checkForReply } from '@/api/verification';
import { withTimeout } from '@/utils/withTimeout';

const interval = 5_000;
const requestLimit = 10_000;

export type ReplyResult = Awaited<ReturnType<typeof checkForReply>>;

type ReplyWatch = {
  /** For the button. A reply that is already on its way is used instead of asking twice. */
  checkNow: () => Promise<ReplyResult | undefined>;
  stop: () => void;
};

/**
 * Asks regularly whether the customer has answered, without a time limit and also after a failed
 * request. Pauses in the background and asks at once on return. It continues until it is stopped.
 */
export function watchReply(id: string, onResult: (result: ReplyResult) => void): ReplyWatch {
  let stopped = false;
  let paused = AppState.currentState === 'background';
  let timer: ReturnType<typeof setTimeout> | undefined;
  let current: Promise<ReplyResult | undefined> | undefined;

  function plan() {
    clearTimeout(timer);
    if (!stopped && !paused) timer = setTimeout(checkNow, interval);
  }

  async function ask(): Promise<ReplyResult | undefined> {
    const result = await withTimeout(() => checkForReply(id), requestLimit);
    current = undefined;
    if (stopped) return undefined;
    onResult(result);
    plan();
    return result;
  }

  async function checkNow(): Promise<ReplyResult | undefined> {
    clearTimeout(timer);
    if (stopped) return undefined;
    current ??= ask();
    return current;
  }

  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'background') {
      paused = true;
      clearTimeout(timer);
    } else if (state === 'active' && paused) {
      paused = false;
      checkNow();
    }
  });

  plan();
  return {
    checkNow,
    stop: () => {
      stopped = true;
      clearTimeout(timer);
      subscription.remove();
    },
  };
}
