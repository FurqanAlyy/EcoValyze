import { useCallback, useEffect, useState } from 'react';

import {
  acceptOffer,
  declineOffer,
  getNewOffer,
  getOffer,
  reportWrongOffer,
  type OfferError,
  type OfferState,
} from '@/api/offers';
import { useAuth } from '@/auth/AuthProvider';
import { goHome, openReviewSent, openSchedule } from '@/sell/navigation';
import type { Result } from '@/types/result';
import type { Offer, Submission } from '@/types/submission';
import { messages } from '@/utils/messages';
import { addsUp } from '@/utils/offers';

import { useRequest } from './useRequest';

type OfferContent =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'open' | 'expired'; submission: Submission; offer: Offer };

export type OfferAction = 'accept' | 'decline' | 'renew';

/** Loads the offer and sends the customer's answer. Opens the next screen when there is one. */
export function useOffer(submissionId: string) {
  const { logOut } = useAuth();
  const { run } = useRequest();
  const [content, setContent] = useState<OfferContent>({ status: 'loading' });
  const [sending, setSending] = useState<OfferAction | null>(null);
  const [error, setError] = useState<string>();

  const show = useCallback(
    async ({ submission, expired }: OfferState) => {
      const { id, status, offer } = submission;
      if (status === 'offerAccepted') openSchedule(id);
      else if (status !== 'submitted' && status !== 'underReview') goHome();
      else if (!offer) openReviewSent(id);
      // Never show a price that does not add up, even if the server sent it.
      else if (!addsUp(offer)) {
        const report = await reportWrongOffer(id);
        if (report.ok) openReviewSent(id);
        else setContent({ status: 'error' });
      } else setContent({ status: expired ? 'expired' : 'open', submission, offer });
    },
    [],
  );

  const fetchOffer = useCallback(async () => {
    const result = await getOffer(submissionId);
    if (result.ok) await show(result.data);
    else if (result.error === 'network') setContent({ status: 'error' });
    else if (result.error === 'invalidSession') await logOut();
    else goHome();
  }, [submissionId, show, logOut]);

  const load = useCallback(() => run(fetchOffer, () => {}), [run, fetchOffer]);
  useEffect(() => {
    load();
  }, [load]);

  /** One answer at a time, so a double tap sends one request. */
  async function send<Data, ErrorCode extends string>(
    action: OfferAction,
    request: () => Promise<Result<Data, ErrorCode | OfferError>>,
    onSuccess: (data: Data) => void | Promise<void>,
    onOtherError?: (error: ErrorCode | OfferError) => boolean,
  ) {
    setError(undefined);
    setSending(action);
    await run(request, async (result) => {
      if (result.ok) await onSuccess(result.data);
      else if (onOtherError?.(result.error)) return;
      else if (result.error === 'network') setError(messages.noConnection);
      else if (result.error === 'invalidSession') await logOut();
      // Answered or replaced elsewhere, so show what the server has now.
      else await fetchOffer();
    });
    setSending(null);
  }

  const offerId = 'offer' in content ? content.offer.id : '';

  return {
    content,
    sending,
    error,
    load,
    clearError: () => setError(undefined),
    accept: () =>
      send(
        'accept',
        () => acceptOffer(submissionId, offerId),
        () => openSchedule(submissionId),
        (code) => {
          if (code !== 'offerExpired') return false;
          setContent((current) =>
            current.status === 'open' ? { ...current, status: 'expired' } : current,
          );
          return true;
        },
      ),
    decline: (reason?: string) =>
      send('decline', () => declineOffer(submissionId, offerId, reason), goHome),
    renew: () => send('renew', () => getNewOffer(submissionId), show),
  };
}
