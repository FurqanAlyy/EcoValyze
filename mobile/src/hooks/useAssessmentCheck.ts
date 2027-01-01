import { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import { goHome } from '@/sell/navigation';
import { watchAssessment } from '@/sell/watchAssessment';
import type { Submission } from '@/types/submission';

export type CheckView = 'checking' | 'finished' | 'timedOut' | 'noConnection' | 'failed';

/** Follows the check of one submission for the Checking screen. */
export function useAssessmentCheck(submissionId: string) {
  const { logOut } = useAuth();
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [view, setView] = useState<CheckView>('checking');
  /** A new object for each try, which starts the effect again. */
  const [attempt, setAttempt] = useState({ restartFailed: false });

  useEffect(
    () =>
      watchAssessment({
        submissionId,
        restartFailed: attempt.restartFailed,
        onUpdate: setSubmission,
        onEnd: (reason) => {
          if (reason === 'invalidSession') logOut();
          else if (reason === 'left') goHome();
          else setView(reason);
        },
      }),
    [submissionId, attempt, logOut],
  );

  const retry = useCallback(() => {
    setAttempt({ restartFailed: view === 'failed' });
    setView('checking');
  }, [view]);

  return { submission, view, retry };
}
