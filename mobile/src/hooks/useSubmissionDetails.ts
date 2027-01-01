import { useCallback, useState } from 'react';

import { answerRevisedOffer } from '@/api/offers';
import { cancelPickup } from '@/api/pickups';
import { getSubmissionDetails } from '@/api/submissions';
import { useAuth } from '@/auth/AuthProvider';
import type { Result } from '@/types/result';
import type { Submission } from '@/types/submission';
import { messages } from '@/utils/messages';

import { useRequest } from './useRequest';
import { useScreenData } from './useScreenData';

type UpdateError = 'invalidSession' | 'network' | 'notFound' | 'notAllowed' | 'alreadyStarted';

export type SubmissionUpdate = 'cancel' | 'approve' | 'decline';

/** One submission with what the customer can do at pickup. Used by the details and revised offer. */
export function useSubmissionDetails(id: string) {
  const { logOut } = useAuth();
  const { run } = useRequest();
  const fetchDetails = useCallback(() => getSubmissionDetails(id), [id]);
  const screen = useScreenData(fetchDetails);
  const { content, load, setData } = screen;
  const [sending, setSending] = useState<SubmissionUpdate | null>(null);
  const [error, setError] = useState<string>();

  /** One update at a time, so a double tap sends one request. */
  async function send(
    update: SubmissionUpdate,
    request: () => Promise<Result<Submission, UpdateError>>,
  ) {
    await run(
      () => {
        setError(undefined);
        setSending(update);
        return request();
      },
      async (result) => {
        // Not after `run`: a second tap returns from it at once.
        setSending(null);
        if (result.ok) {
          const bankAccount = content.status === 'ready' ? content.data.bankAccount : null;
          setData({ submission: result.data, bankAccount });
        } else if (result.error === 'invalidSession') await logOut();
        else if (result.error === 'network') setError(messages.noConnection);
        else {
          setError(
            result.error === 'alreadyStarted' ? messages.alreadyStarted : messages.cannotChange,
          );
          // It changed elsewhere, so show what the server has now.
          await load();
        }
      },
    );
  }

  const revisedOfferId =
    content.status === 'ready' ? (content.data.submission.revisedOffer?.id ?? '') : '';

  return {
    ...screen,
    sending,
    error,
    clearError: () => setError(undefined),
    cancel: () => send('cancel', () => cancelPickup(id)),
    approve: () =>
      send('approve', () => answerRevisedOffer(id, revisedOfferId, { decision: 'approved' })),
    decline: (reason?: string) =>
      send('decline', () =>
        answerRevisedOffer(id, revisedOfferId, { decision: 'declined', reason }),
      ),
  };
}
