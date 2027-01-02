import { router, useNavigation, usePreventRemove } from 'expo-router';
import { createContext, use, useState, type ReactNode } from 'react';

import { createSubmission, replacePhotos, type ReplacePhotosResult } from '@/api/submissions';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { useRequest } from '@/hooks/useRequest';
import type { NewSubmission, Submission } from '@/types/submission';
import { messages } from '@/utils/messages';
import { withTimeout } from '@/utils/withTimeout';

import {
  createDraft,
  createRetakeDraft,
  hasAnswers,
  hasNewPhotos,
  toNewSubmission,
  type Draft,
} from './draft';
import { closeChange, openCheckingFromHome } from './navigation';

const uploadTimeout = 60_000;
const uploadFailed =
  'We could not upload your photos. They are still here. Check your internet and try again.';

type SellContextValue = {
  draft: Draft;
  updateDraft: (change: (draft: Draft) => Draft) => void;
  /** Leaves the selling steps. Asks first if anything was entered. */
  close: () => void;
  /** False until a photo is replaced, when retaking the photos of a submission. */
  canSubmit: boolean;
  submitLabel: string;
  submitting: boolean;
  uploadError?: string;
  submit: () => void;
};

const SellContext = createContext<SellContextValue | null>(null);

export function useSell(): SellContextValue {
  const value = use(SellContext);
  if (!value) throw new Error('useSell must be used inside SellProvider');
  return value;
}

type SellProviderProps = {
  children: ReactNode;
  /** Sends new photos for this submission instead of creating one. */
  replacing?: Submission;
};

/** Holds one draft in memory. It is gone when the customer leaves the selling steps. */
export function SellProvider({ children, replacing }: SellProviderProps) {
  const navigation = useNavigation();
  const { logOut } = useAuth();
  const { loading: submitting, run } = useRequest();
  const [draft, setDraft] = useState(() =>
    replacing ? createRetakeDraft(replacing) : createDraft(),
  );
  const [uploadError, setUploadError] = useState<string>();
  const [askingToLeave, setAskingToLeave] = useState(false);
  const [finished, setFinished] = useState(false);

  // No check runs on these photos, because a person looks at them.
  const forReview = replacing?.status === 'underReview';
  const changed = replacing ? hasNewPhotos(draft, replacing) : hasAnswers(draft);

  // Covers every way out: Close, the back arrow, the Android back button and the iOS swipe.
  const allowLeaving = usePreventRemove(!finished && (submitting || changed), () => {
    if (!submitting) setAskingToLeave(true);
  });

  function leave(go: () => void) {
    setAskingToLeave(false);
    setFinished(true);
    allowLeaving();
    go();
  }

  function updateDraft(change: (draft: Draft) => Draft) {
    setDraft(change);
    setUploadError(undefined);
  }

  function submit() {
    const input = toNewSubmission(draft);
    if (!input) return;
    setUploadError(undefined);
    run(
      () => withTimeout(() => send(input, replacing), uploadTimeout),
      async (result) => {
        if (result.ok) {
          const { id } = result.data;
          leave(() => {
            if (forReview) closeChange();
            else if (replacing) openCheckingFromHome(id);
            else router.replace({ pathname: '/checking/[id]', params: { id } });
          });
        } else if (result.error === 'blurryPhoto') {
          const { photoType } = result;
          updateDraft((current) => ({
            ...current,
            photos: {
              ...current.photos,
              [photoType]: { image: current.photos[photoType].image, blurry: true },
            },
          }));
        } else if (result.error === 'invalidSession') {
          setFinished(true);
          allowLeaving();
          await logOut();
        } else {
          setUploadError(result.error === 'network' ? uploadFailed : messages.cannotChange);
        }
      },
    );
  }

  return (
    <SellContext
      value={{
        draft,
        updateDraft,
        close: () => navigation.goBack(),
        canSubmit: !replacing || changed,
        submitLabel: forReview ? 'Send photos' : 'Assess device',
        submitting,
        uploadError,
        submit,
      }}
    >
      {children}
      <BottomSheet
        visible={askingToLeave}
        title="Leave without finishing?"
        onClose={() => setAskingToLeave(false)}
        actions={
          <>
            <Button label="Keep going" onPress={() => setAskingToLeave(false)} />
            <Button label="Leave" onPress={() => leave(() => navigation.goBack())} variant="text" />
          </>
        }
      >
        <AppText color="textSecondary">
          {replacing
            ? 'Your new photos will not be saved. Your earlier photos are kept.'
            : 'Your photos and details for this device will not be saved.'}
        </AppText>
      </BottomSheet>
    </SellContext>
  );
}

/** A late reply is safe to ignore, because the server handles each draft only once. */
function send(input: NewSubmission, replacing?: Submission): Promise<ReplacePhotosResult> {
  return replacing
    ? replacePhotos({ ...input, submissionId: replacing.id })
    : createSubmission(input);
}
