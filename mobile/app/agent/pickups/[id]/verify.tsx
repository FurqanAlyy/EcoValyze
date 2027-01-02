import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator } from 'react-native';

import { ApprovedStep, WaitingStep } from '@/agent/AnswerSteps';
import { ChecklistFlow } from '@/agent/ChecklistFlow';
import { backToPickups } from '@/agent/navigation';
import { useVisit } from '@/agent/useVisit';
import { deleteVisitDraft } from '@/agent/visitDraft';
import { ReturnDevice, VisitEnd } from '@/agent/VisitResult';
import { closePickup } from '@/api/verification';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TabScreen } from '@/components/TabScreen';
import { colors } from '@/theme';

/** One visit from the first check until it is closed. The server decides which step it is at. */
export default function VerifyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useVisit(id);
  const { content, load, gone, error, sending, send, setVisit } = state;
  const visit = content.status === 'ready' ? content.data : undefined;
  const { step, date } = visit ?? {};

  // The server has the answers now, also when its reply was lost the first time.
  useEffect(() => {
    if (date && step && step !== 'checking' && step !== 'notStarted') {
      deleteVisitDraft({ id, date });
    }
  }, [id, date, step]);

  if (gone) {
    return (
      <TabScreen header={<ScreenHeader size="agent" onBack={backToPickups} />}>
        <CenteredMessage
          title="Not on your list today"
          text="This pickup was moved to another day or agent."
          size="agent"
        />
      </TabScreen>
    );
  }
  if (content.status === 'error') {
    return <ConnectionError onRetry={load} aboveTabBar size="agent" />;
  }
  if (!visit) {
    return (
      <TabScreen header={<ScreenHeader size="agent" onBack={() => router.back()} />}>
        <ActivityIndicator color={colors.text} accessibilityLabel="Loading the visit" />
      </TabScreen>
    );
  }

  switch (visit.step) {
    case 'notStarted':
      return <Redirect href={{ pathname: '/agent/pickups/[id]', params: { id } }} />;
    case 'checking':
      return <ChecklistFlow visit={visit} state={state} onLeave={() => router.back()} />;
    case 'waiting':
      return <WaitingStep visit={visit} state={state} />;
    case 'approved':
      return <ApprovedStep visit={visit} state={state} />;
    case 'returnDevice':
      return (
        <ReturnDevice
          visit={visit}
          footer={
            <>
              {error ? <FieldMessage tone="error" text={error} size="agent" /> : null}
              <Button
                label="Close pickup"
                size="agent"
                onPress={() => send(() => closePickup(id), setVisit)}
                loading={sending}
              />
            </>
          }
        />
      );
    default:
      return <VisitEnd visit={visit} />;
  }
}
