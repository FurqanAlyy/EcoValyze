import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

import { closeVisitWithoutPrice, confirmHandover, previewPrice, sendRevisedOffer } from '@/api/verification';
import type { NoPriceReason, PricePreview, VisitProgress } from '@/types/verification';

import { ChecklistStep } from './ChecklistStep';
import { HandoverSheet } from './HandoverSheet';
import { NoPriceStep } from './NoPriceStep';
import { ReviseStep } from './ReviseStep';
import type { useVisit } from './useVisit';
import { toInspectionInput, useVisitDraft } from './useVisitDraft';

type View =
  | { name: 'checklist'; confirming: boolean }
  | { name: 'revise'; preview: Extract<PricePreview, { outcome: 'revised' }> }
  | { name: 'noPrice'; reason: NoPriceReason };

const checklist: View = { name: 'checklist', confirming: false };

type ChecklistFlowProps = {
  visit: VisitProgress;
  state: ReturnType<typeof useVisit>;
  onLeave: () => void;
};

/** From the first check until the agent sends, closes or confirms something. */
export function ChecklistFlow({ visit, state, onLeave }: ChecklistFlowProps) {
  const { id } = visit.stop;
  const { send, sending, error, clearError, setVisit } = state;
  const draftState = useVisitDraft({ id, date: visit.date });
  const { draft } = draftState;
  const [view, setView] = useState<View>(checklist);
  const input = toInspectionInput(draft);
  const isOnChecklist = view.name === 'checklist';

  function show(next: View) {
    clearError();
    setView(next);
  }

  // Back goes to the checklist first, as the button on these steps does.
  useEffect(() => {
    if (isOnChecklist) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!sending) setView(checklist);
      return true;
    });
    return () => subscription.remove();
  }, [isOnChecklist, sending]);

  /** The server decides what the answers mean for the price. */
  const continueWithAnswers = () =>
    send(
      () => previewPrice(id, draft.answers),
      (preview) => {
        if (preview.outcome === 'unchanged') setView({ name: 'checklist', confirming: true });
        else if (preview.outcome === 'noPrice') setView({ name: 'noPrice', reason: preview.reason });
        else setView({ name: 'revise', preview });
      },
    );

  const shared = { visit, draftState, error, sending, onBack: () => show(checklist) };
  if (view.name === 'revise') {
    return (
      <ReviseStep
        {...shared}
        preview={view.preview}
        onSend={() =>
          send(
            () =>
              sendRevisedOffer(id, { ...input, requestId: draft.requestId, reason: draft.reason }),
            setVisit,
          )
        }
      />
    );
  }
  if (view.name === 'noPrice') {
    return (
      <NoPriceStep
        {...shared}
        reason={view.reason}
        onClose={() => send(() => closeVisitWithoutPrice(id, input), setVisit)}
      />
    );
  }
  return (
    <>
      <ChecklistStep
        {...shared}
        error={view.confirming ? undefined : error}
        onBack={onLeave}
        onContinue={continueWithAnswers}
      />
      {view.confirming && visit.agreedPrice !== null ? (
        <HandoverSheet
          customerName={visit.stop.customerName}
          price={visit.agreedPrice}
          error={error}
          loading={sending}
          onConfirm={(confirmation) =>
            send(() => confirmHandover(id, confirmation, input), setVisit)
          }
          onClose={() => show(checklist)}
        />
      ) : null}
    </>
  );
}
