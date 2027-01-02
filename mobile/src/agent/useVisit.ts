import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { getVisit, type VerificationError } from '@/api/verification';
import { useAuth } from '@/auth/AuthProvider';
import { useRequest } from '@/hooks/useRequest';
import { useScreenData } from '@/hooks/useScreenData';
import type { Result } from '@/types/result';
import { messages } from '@/utils/messages';

import { watchReply } from './watchReply';

/** One visit, the requests that change it, and the customer's reply while it is awaited. */
export function useVisit(id: string) {
  const { logOut } = useAuth();
  const { loading: sending, run } = useRequest();
  const [gone, setGone] = useState(false);
  const [error, setError] = useState<string>();
  const request = useCallback(() => getVisit(id), [id]);
  const onGone = useCallback(() => setGone(true), []);
  const { content, load, setData } = useScreenData(request, onGone);

  /** One request at a time, so a double tap sends one. */
  function send<Data>(
    ask: () => Promise<Result<Data, VerificationError>>,
    onDone: (data: Data) => void,
  ) {
    setError(undefined);
    return run(ask, async (result) => {
      if (result.ok) onDone(result.data);
      else if (result.error === 'invalidSession') await logOut();
      else if (result.error === 'notFound') setGone(true);
      else if (result.error === 'network') setError(messages.noConnection);
      else if (result.error === 'invalidDetails') setError(messages.checkDetails);
      // It is at another step now, so show that.
      else await load();
    });
  }

  const isFocused = useIsFocused();
  const isWaiting = content.status === 'ready' && content.data.step === 'waiting';
  const watch = useRef<ReturnType<typeof watchReply>>(undefined);
  const [replyError, setReplyError] = useState<string>();
  useEffect(() => {
    if (!isWaiting || !isFocused) return;
    const started = watchReply(id, (result) => {
      setReplyError(!result.ok && result.error === 'network' ? messages.noReplyCheck : undefined);
      if (result.ok) setData(result.data);
      else if (result.error === 'invalidSession') logOut();
      else if (result.error !== 'network') setGone(true);
    });
    watch.current = started;
    return started.stop;
  }, [isWaiting, isFocused, id, setData, logOut]);
  const checkReply = useCallback(async () => watch.current?.checkNow(), []);

  return {
    content,
    load,
    gone,
    error,
    clearError: () => setError(undefined),
    sending,
    send,
    setVisit: setData,
    replyError,
    checkReply,
  };
}
