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
import { goHome, openAssistant, openSchedule } from '@/sell/navigation';
import { colors, radius, spacing } from '@/theme';
import type { Offer, RevisedOffer, Submission } from '@/types/submission';
import { formatAmount, formatPkr } from '@/utils/formatPkr';
import { formatDateTime } from '@/utils/pakistanTime';
import { describeFindings, revisedAddsUp } from '@/utils/offers';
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
  const hasLeft = revisedOffer?.expiresAt !== undefined;
  const isClosed = submission.status === 'cancelled';
  if (!revisedOffer || revisedOffer.decision !== 'pending' || isClosed) {
    const needsPickup = revisedOffer?.decision === 'approved' && submission.status === 'offerAccepted';
    return (
      <TabScreen
        header={header}
        footer={
          needsPickup ? (
            <Button label="Choose a pickup time" onPress={() => openSchedule(id)} />
          ) : (
            <Button label="Back to home" onPress={goHome} />
          )
        }
      >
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
        <Steps submission={submission} />
      </TabScreen>
      {declining ? (
        <DeclineSheet
          title="Decline the revised offer?"
          text={`${
            hasLeft ? `Your ${device} stays with you.` : `The agent will hand your ${device} back now.`
          } There is no charge and no payment.`}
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
  const { revisedOffer, device, status } = submission;
  const word = deviceWords[device.category];
  const hasLeft = revisedOffer?.expiresAt !== undefined;
  if (status === 'cancelled') {
    return (
      <ScreenTitle
        title="This offer has expired"
        description={`Your ${word} stays with you. There is no charge. You can value it again.`}
      />
    );
  }
  if (revisedOffer?.decision === 'approved' && status === 'offerAccepted') {
    return (
      <ScreenTitle
        title="Revised offer approved"
        description={`Choose a new pickup time. We collect your ${word} at ${formatPkr(revisedOffer.amount)}.`}
      />
    );
  }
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
        description={`Your ${word} stays with you. ${
          hasLeft ? '' : 'The agent will hand it back now. '
        }There is no charge.`}
      />
    );
  }
  return <ScreenTitle title="There is no revised offer" />;
}

type EvidenceProps = { revisedOffer: RevisedOffer; agentName: string };

function Evidence({ revisedOffer, agentName }: EvidenceProps) {
  const { evidencePhotos, reason } = revisedOffer;
  const findings = describeFindings(revisedOffer);
  const isOne = evidencePhotos.length === 1;
  return (
    <>
      <View style={styles.section}>
        <StatusLabel label="Your approval is needed" tone="warning" icon="alert" />
        <ScreenTitle
          title={`Agent found ${findings}`}
          description={`${reason} ${agentName} took ${isOne ? 'this photo' : 'these photos'} at pickup.`}
        />
      </View>
      <View style={styles.photos}>
        {evidencePhotos.map((photo, index) => (
          <View key={index} style={styles.photoFrame}>
            <Image
              source={photo}
              accessible
              accessibilityRole="image"
              accessibilityLabel={
                isOne
                  ? `Photo by the agent: ${findings}`
                  : `Photo ${index + 1} by the agent: ${findings}`
              }
              style={isOne ? styles.photo : styles.photoFill}
            />
          </View>
        ))}
      </View>
    </>
  );
}

function RevisedPrice({ offer, revisedOffer }: { offer: Offer; revisedOffer: RevisedOffer }) {
  const { deductions, amount } = revisedOffer;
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
        {deductions.map(({ label, amount: cut }) => (
          <PriceRow key={label} label={label} value={formatAmount(cut)} />
        ))}
      </View>
    </View>
  );
}

function Steps({ submission: { pickup, revisedOffer } }: { submission: Submission }) {
  if (revisedOffer?.expiresAt) {
    return (
      <View style={styles.steps}>
        <Timeline
          items={[
            { title: 'Visit closed', caption: 'The agent left the device with you', state: 'done' },
            {
              title: 'Your decision',
              caption: `Open until ${formatDateTime(revisedOffer.expiresAt)}`,
              state: 'current',
            },
            {
              title: 'New pickup',
              caption: 'You choose a time after you approve',
              state: 'upcoming',
            },
          ]}
        />
      </View>
    );
  }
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
  photos: { flexDirection: 'row', gap: spacing.s },
  photoFill: { width: '100%', height: '100%' },
  photoFrame: {
    flex: 1,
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
