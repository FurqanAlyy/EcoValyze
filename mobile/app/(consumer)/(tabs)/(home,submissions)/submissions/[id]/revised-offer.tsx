import { router, useLocalSearchParams, useSegments } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';

import type { SubmissionDetails } from '@/api/submissions';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CallButton } from '@/components/CallButton';
import { ConnectionError } from '@/components/ConnectionError';
import { DeclineSheet } from '@/components/DeclineSheet';
import { FieldMessage } from '@/components/FieldMessage';
import { PriceRow } from '@/components/PriceRow';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenTitle } from '@/components/ScreenTitle';
import { StatusLabel } from '@/components/StatusLabel';
import { TabScreen } from '@/components/TabScreen';
import { Timeline } from '@/components/Timeline';
import { useSubmissionDetails } from '@/hooks/useSubmissionDetails';
import { goHome, openAssistant } from '@/sell/navigation';
import { colors, radius, spacing } from '@/theme';
import type { Offer, Pickup, RevisedOffer } from '@/types/submission';
import { formatAmount, formatPkr } from '@/utils/formatPkr';
import { revisedAddsUp } from '@/utils/offers';
import { deviceWords, isWaitingForApproval } from '@/utils/submissions';
import { formatPickup } from '@/utils/timeline';

export default function RevisedOfferScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tab = useSegments().some((segment) => segment === '(home)') ? 'home' : 'submissions';
  const details = useSubmissionDetails(id);
  const { content, error, sending } = details;
  const [declining, setDeclining] = useState(false);
  const header = (
    <ScreenHeader
      onBack={() => router.back()}
      action={
        <Button label="Ask a question" variant="link" onPress={() => openAssistant(tab, id)} />
      }
    />
  );

  if (content.status === 'error') return <ConnectionError onRetry={details.load} aboveTabBar />;
  if (content.status === 'loading') {
    return (
      <TabScreen header={header}>
        <ActivityIndicator color={colors.text} accessibilityLabel="Loading the revised offer" />
      </TabScreen>
    );
  }

  const { submission } = content.data;
  const { offer, revisedOffer, pickup } = submission;
  if (!revisedOffer || revisedOffer.decision !== 'pending') {
    return (
      <TabScreen header={header} footer={<Button label="Back to home" onPress={goHome} />}>
        <Answered {...content.data} />
      </TabScreen>
    );
  }
  if (!offer || !isWaitingForApproval(submission) || !revisedAddsUp(offer, revisedOffer)) {
    // Never show a price that does not add up, even if the server sent it.
    return (
      <TabScreen
        header={header}
        footer={pickup?.agentPhone ? <CallButton label="Call agent" phone={pickup.agentPhone} /> : null}
      >
        <ScreenTitle
          title="We cannot show this offer"
          description="The price does not add up, so you cannot answer it yet. Your device stays with you."
        />
      </TabScreen>
    );
  }

  const device = deviceWords[submission.device.category];
  return (
    <>
      <TabScreen
        header={header}
        gap={12}
        footer={
          <>
            {error && !declining ? <FieldMessage tone="error" text={error} /> : null}
            <Button
              label={`Approve ${formatPkr(revisedOffer.amount)}`}
              onPress={details.approve}
              loading={sending === 'approve'}
              disabled={sending !== null}
            />
            <Button
              label="Decline and keep device"
              variant="text"
              onPress={() => {
                details.clearError();
                setDeclining(true);
              }}
              disabled={sending !== null}
            />
          </>
        }
      >
        <Evidence revisedOffer={revisedOffer} agentName={pickup?.agentName ?? 'The agent'} />
        <RevisedPrice offer={offer} revisedOffer={revisedOffer} />
        <Steps pickup={pickup} />
      </TabScreen>
      {declining ? (
        <DeclineSheet
          title="Decline the revised offer?"
          text={`The agent will hand your ${device} back now. There is no charge and no payment.`}
          error={error}
          loading={sending === 'decline'}
          onDecline={details.decline}
          onClose={() => setDeclining(false)}
        />
      ) : null}
    </>
  );
}

/** What was saved, which is the first answer. */
function Answered({ submission, bankAccount }: SubmissionDetails) {
  const { revisedOffer, device } = submission;
  if (revisedOffer?.decision === 'approved') {
    const account = bankAccount ? ` to the account ending ${bankAccount.last4}` : '';
    return (
      <ScreenTitle
        title="Revised offer approved"
        description={`${formatPkr(revisedOffer.amount)} will be sent by bank transfer${account}.`}
      />
    );
  }
  if (revisedOffer?.decision === 'declined') {
    return (
      <ScreenTitle
        title="Offer declined"
        description={`Your ${deviceWords[device.category]} stays with you. The agent will hand it back now. There is no charge.`}
      />
    );
  }
  return <ScreenTitle title="There is no revised offer" />;
}

type EvidenceProps = { revisedOffer: RevisedOffer; agentName: string };

function Evidence({ revisedOffer, agentName }: EvidenceProps) {
  return (
    <>
      <View style={styles.section}>
        <StatusLabel label="Your approval is needed" tone="warning" icon="alert" />
        <ScreenTitle
          title={`Agent found ${revisedOffer.finding}`}
          description={`${revisedOffer.reason} ${agentName} took this photo at pickup.`}
        />
      </View>
      <View style={styles.photoFrame}>
        <Image
          source={revisedOffer.evidencePhoto}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Photo by the agent: ${revisedOffer.finding}`}
          style={styles.photo}
        />
      </View>
    </>
  );
}

function RevisedPrice({ offer, revisedOffer }: { offer: Offer; revisedOffer: RevisedOffer }) {
  const { deduction, amount } = revisedOffer;
  return (
    <View style={styles.section}>
      <View>
        <AppText color="textSecondary">Revised offer</AppText>
        <AppText variant="price" weight="semibold" tabular>
          {formatPkr(amount)}
        </AppText>
      </View>
      <View>
        <PriceRow label="Original offer" value={formatAmount(offer.amount)} />
        <PriceRow label={deduction.label} value={formatAmount(deduction.amount)} />
      </View>
    </View>
  );
}

function Steps({ pickup }: { pickup?: Pickup }) {
  return (
    <View style={styles.steps}>
      <Timeline
        items={[
          {
            title: 'Pickup scheduled',
            caption: pickup && formatPickup(pickup),
            state: 'done',
          },
          { title: 'Device verified', caption: 'Waiting for your decision', state: 'current' },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.s },
  photoFrame: {
    height: 108,
    borderRadius: radius.photo,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  // Shows the part of the photo that starts 18% from the top, as in the design.
  photo: {
    position: 'absolute',
    top: '18%',
    width: '100%',
    height: undefined,
    aspectRatio: 7 / 5,
    transform: [{ translateY: '-18%' }],
  },
  steps: { paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
});
