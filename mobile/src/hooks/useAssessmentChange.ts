import { useCallback, useState } from 'react';

import { requestManualReview, type ChangeResult } from '@/api/assessments';
import { useAuth } from '@/auth/AuthProvider';
import { openReviewSent } from '@/sell/navigation';
import type { Pkr, Submission } from '@/types/submission';
import { messages } from '@/utils/messages';

import { useRequest } from './useRequest';

/** The change would cancel this offer, so the customer must agree first. */
export type OfferConfirmation = { amount: Pkr; confirm: () => void; cancel: () => void };

type ChangeRequest = (options: { cancelOffer: boolean }) => Promise<ChangeResult>;

/** Sends one change at a time and holds the message to show when it fails. */
export function useAssessmentChange() {
  const { logOut } = useAuth();
  const { loading, run } = useRequest();
  const [error, setError] = useState<string>();
  const [warning, setWarning] = useState<{ amount: Pkr; confirm: () => void } | null>(null);

  const send = useCallback(
    (request: ChangeRequest, onSuccess: (submission: Submission) => void) => {
      const attempt = (cancelOffer: boolean) => {
        setError(undefined);
        return run(
          () => request({ cancelOffer }),
          async (result) => {
            if (!result.ok && result.error === 'hasOffer') {
              setWarning({ amount: result.amount, confirm: () => attempt(true) });
              return;
            }
            setWarning(null);
            if (result.ok) onSuccess(result.data);
            else if (result.error === 'invalidSession') await logOut();
            else setError(result.error === 'network' ? messages.noConnection : messages.cannotChange);
          },
        );
      };
      return attempt(false);
    },
    [run, logOut],
  );
  const clearError = useCallback(() => setError(undefined), []);
  const confirmation: OfferConfirmation | null = warning && {
    ...warning,
    cancel: () => setWarning(null),
  };
  return { loading, error, confirmation, send, clearError };
}

/** Asks for a person to look at the photos, then opens the confirmation. */
export function useManualReview(submissionId: string) {
  const change = useAssessmentChange();
  const request = () =>
    change.send(
      (options) => requestManualReview(submissionId, options),
      () => openReviewSent(submissionId),
    );
  return { ...change, request };
}
