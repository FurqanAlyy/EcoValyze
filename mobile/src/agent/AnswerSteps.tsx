import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { confirmHandover, leaveWithoutReply } from '@/api/verification';
import { Button } from '@/components/Button';
import { AppText } from '@/components/AppText';
import { CallButton } from '@/components/CallButton';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { FieldMessage } from '@/components/FieldMessage';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TabScreen } from '@/components/TabScreen';
import { Timeline } from '@/components/Timeline';
import { useRequest } from '@/hooks/useRequest';
import { colors } from '@/theme';
import type { VisitProgress } from '@/types/verification';
import { formatPkr } from '@/utils/formatPkr';
import { formatTime } from '@/utils/pakistanTime';

import { HandoverSheet } from './HandoverSheet';
import { getFirstName } from './names';
import { backToPickups } from './navigation';
import type { useVisit } from './useVisit';
import { LargePrice, StepIntro } from './VisitResult';

type AnswerStepProps = { visit: VisitProgress; state: ReturnType<typeof useVisit> };

/** Nothing here can complete the handover. Only the customer's answer changes the step. */
export function WaitingStep({ visit, state }: AnswerStepProps) {
  const { stop, revisedOffer, canLeave, answerHours } = visit;
  const { replyError, checkReply, send, sending, error, clearError, setVisit } = state;
  const [leaving, setLeaving] = useState(false);
  const { loading, run } = useRequest();
  const [hasNoReply, setHasNoReply] = useState(false);
  const name = getFirstName(stop.customerName);
  if (!revisedOffer) return null;

  const check = () => {
    setHasNoReply(false);
    return run(checkReply, (result) =>
      setHasNoReply(result?.ok === true && result.data.step === 'waiting'),
    );
  };
  return (
    <>
      <TabScreen
        header={<ScreenHeader size="agent" title={stop.deviceName} onBack={backToPickups} />}
        gap={12}
        footer={
          <>
            {replyError ? <FieldMessage tone="error" text={replyError} size="agent" /> : null}
            {hasNoReply && !replyError ? (
              <AppText weight="semibold" accessibilityLiveRegion="polite" style={styles.centered}>
                {name} has not answered yet.
              </AppText>
            ) : null}
            {stop.phone ? (
              <CallButton label={`Call ${name}`} phone={stop.phone} icon="call" size="agent" />
            ) : null}
            <Button
              label="Check for a reply"
              variant="text"
              size="agent"
              onPress={check}
              loading={loading}
            />
            {canLeave ? (
              <Button
                label="Leave without a reply"
                variant="text"
                size="agent"
                onPress={() => setLeaving(true)}
              />
            ) : null}
          </>
        }
      >
        <StepIntro
          status="Do not take the device yet"
          tone="warning"
          icon="alert"
          title={`Waiting for ${name}`}
          text={`The revised offer is open for review in the customer’s app. The device stays with ${name} until it is approved.`}
        />
        <LargePrice
          label="Revised offer"
          amount={revisedOffer.amount}
          note={`Agreed offer was ${formatPkr(revisedOffer.agreedOffer)}`}
        />
        <View style={styles.steps}>
          <Timeline
            size="agent"
            items={[
              { title: 'Offer sent', caption: formatTime(revisedOffer.sentAt), state: 'done' },
              {
                title: 'Waiting for a reply',
                caption: `This screen updates when ${name} answers`,
                state: 'current',
              },
            ]}
          />
        </View>
      </TabScreen>
      {leaving ? (
        <ConfirmSheet
          title="Leave without a reply?"
          text={`The device stays with ${name} and this visit closes. The revised offer of ${formatPkr(revisedOffer.amount)} stays open to them for ${answerHours} hours. Taking the device then needs a new visit.`}
          confirmLabel="Leave without a reply"
          cancelLabel="Keep waiting"
          size="agent"
          error={error}
          loading={sending}
          onConfirm={() => send(() => leaveWithoutReply(stop.id), setVisit)}
          onClose={() => {
            clearError();
            setLeaving(false);
          }}
        />
      ) : null}
    </>
  );
}

export function ApprovedStep({ visit, state }: AnswerStepProps) {
  const { stop, agreedPrice } = visit;
  const { send, sending, error, clearError, setVisit } = state;
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <TabScreen
        header={<ScreenHeader size="agent" title={stop.deviceName} onBack={backToPickups} />}
        gap={12}
        footer={
          <Button label="Confirm handover" size="agent" onPress={() => setConfirming(true)} />
        }
      >
        <StepIntro
          status="Approved by customer"
          tone="success"
          icon="check"
          title={`${getFirstName(stop.customerName)} approved`}
          text="You can take the device now. Confirm the handover to send the payment."
        />
        {agreedPrice === null ? null : <LargePrice label="Final price" amount={agreedPrice} />}
      </TabScreen>
      {confirming && agreedPrice !== null ? (
        <HandoverSheet
          customerName={stop.customerName}
          price={agreedPrice}
          error={error}
          loading={sending}
          onConfirm={(confirmation) => send(() => confirmHandover(stop.id, confirmation), setVisit)}
          onClose={() => {
            clearError();
            setConfirming(false);
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  steps: { paddingTop: 20, borderTopWidth: 1, borderTopColor: colors.border },
});
