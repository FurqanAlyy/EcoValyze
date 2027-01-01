import { useCallback, useEffect, useState } from 'react';

import { getSubmission } from '@/api/submissions';
import { useAuth } from '@/auth/AuthProvider';
import { goHome } from '@/sell/navigation';
import type { Submission } from '@/types/submission';

import { useRequest } from './useRequest';

type SubmissionContent =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; submission: Submission };

/** Loads one submission. Goes to Home if it does not exist. */
export function useSubmission(id: string) {
  const { logOut } = useAuth();
  const { run } = useRequest();
  const [content, setContent] = useState<SubmissionContent>({ status: 'loading' });

  const load = useCallback(
    () =>
      run(
        () => getSubmission(id),
        async (result) => {
          if (result.ok) setContent({ status: 'ready', submission: result.data });
          else if (result.error === 'network') setContent({ status: 'error' });
          else if (result.error === 'invalidSession') await logOut();
          else goHome();
        },
      ),
    [run, id, logOut],
  );
  useEffect(() => {
    load();
  }, [load]);

  const setSubmission = useCallback(
    (submission: Submission) => setContent({ status: 'ready', submission }),
    [],
  );
  return { content, load, setSubmission };
}
