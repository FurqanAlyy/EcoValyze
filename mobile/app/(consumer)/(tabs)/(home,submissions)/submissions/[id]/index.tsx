import { router, useLocalSearchParams, useSegments } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';

import { RevisedOfferAlert } from '@/components/ActiveSubmission';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { CallAgentButton } from '@/components/CallAgentButton';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { ValueRow } from '@/components/ListRow';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenTitle } from '@/components/ScreenTitle';
import { TabScreen } from '@/components/TabScreen';
import { Timeline } from '@/components/Timeline';
import { useSubmissionDetails } from '@/hooks/useSubmissionDetails';
import { openRevisedOffer } from '@/sell/navigation';
import { colors, radius, spacing, type ColorName } from '@/theme';
import type { Submission } from '@/types/submission';
import { formatPkr } from '@/utils/formatPkr';
import { messages } from '@/utils/messages';
import { revisedAddsUp } from '@/utils/offers';
import { formatDate } from '@/utils/pakistanTime';
import {
  canChangePickup,
  describeDevice,
  deviceWords,
  getAgreedPrice,
  getMainPhoto,
  getSubmissionName,
  isActive,
  isWaitingForApproval,
} from '@/utils/submissions';
import { getTimeline } from '@/utils/timeline';

export default function SubmissionDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const inHomeTab = useSegments().some((segment) => segment === '(home)');
  const details = useSubmissionDetails(id);
  const { content, error, sending } = details;
  const [cancelling, setCancelling] = useState(false);
  const header = <ScreenHeader onBack={() => router.back()} />;

  if (content.status === 'error') return <ConnectionError onRetry={details.load} aboveTabBar />;
  if (content.status === 'loading') {
    return (
      <TabScreen header={header}>
        <ScreenTitle title="Submission details" />
        <ActivityIndicator color={colors.text} accessibilityLabel="Loading your submission" />
      </TabScreen>
    );
  }

  const { submission, bankAccount } = content.data;
  const { status, pickup, revisedOffer, offer } = submission;
  const active = isActive(submission);
  const canChange = canChangePickup(submission);
  const agentPhone = status === 'pickupScheduled' ? pickup?.agentPhone : undefined;
  const canValueAgain = status === 'declined' || status === 'cancelled';
  // The sheet closes by itself when the pickup can no longer be cancelled.
  const showCancelSheet = cancelling && canChange;
  const message = showCancelSheet
    ? undefined
    : (error ?? (content.refreshFailed ? messages.noConnection : undefined));
  const footer =
    message || agentPhone || canChange || canValueAgain ? (
      <>
        {message ? <FieldMessage tone="error" text={message} /> : null}
        {agentPhone ? <CallAgentButton phone={agentPhone} /> : null}
        {canChange ? (
          <>
            <Button
              label="Change pickup time"
              variant="text"
              onPress={() => {
                details.clearError();
                router.push({ pathname: '/schedule/[id]', params: { id } });
              }}
            />
            <View style={styles.cancel}>
              <Button
                label="Cancel pickup"
                variant="link"
                onPress={() => {
                  details.clearError();
                  setCancelling(true);
                }}
              />
            </View>
          </>
        ) : null}
        {canValueAgain ? <Button label="Value again" onPress={() => router.push('/sell')} /> : null}
      </>
    ) : null;

  return (
    <>
      <TabScreen header={header} gap={active ? 24 : 20} footer={footer}>
        <ScreenTitle title="Submission details" />
        <DeviceSummary submission={submission} />
        {isWaitingForApproval(submission) && revisedOffer && revisedAddsUp(offer, revisedOffer) ? (
          <RevisedOfferAlert
            amount={revisedOffer.amount}
            onPress={() => openRevisedOffer(id, inHomeTab ? 'home' : 'submissions')}
          />
        ) : null}
        <Outcome submission={submission} />
        <View style={[styles.section, active ? styles.statusActive : styles.statusFinished]}>
          <View style={styles.heading}>
            <AppText variant="section" weight="semibold" accessibilityRole="header">
              Status
            </AppText>
            <View style={styles.question}>
              <Button
                label="Ask a question"
                variant="link"
                onPress={() => router.push('/assistant')}
              />
            </View>
          </View>
          <Timeline items={getTimeline(submission, bankAccount)} compact={!active} />
        </View>
      </TabScreen>
      {showCancelSheet ? (
        <CancelSheet
          submission={submission}
          error={error}
          loading={sending === 'cancel'}
          onCancel={details.cancel}
          onClose={() => setCancelling(false)}
        />
      ) : null}
    </>
  );
}

function DeviceSummary({ submission }: { submission: Submission }) {
  const price = getAgreedPrice(submission);
  const description = describeDevice(submission);
  return (
    <View style={styles.device}>
      <Image
        source={getMainPhoto(submission)?.image}
        accessible={false}
        style={styles.photo}
      />
      <View style={styles.deviceText}>
        <AppText variant="section" weight="semibold">
          {getSubmissionName(submission)}
        </AppText>
        {price === undefined ? null : (
          <AppText variant="section" weight="semibold" tabular>
            {formatPkr(price)}
          </AppText>
        )}
        {description ? (
          <AppText variant="caption" color="textSecondary">
            {description}
          </AppText>
        ) : null}
        <AppText variant="caption" color="textSecondary" tabular>
          Reference {submission.reference}
        </AppText>
      </View>
    </View>
  );
}

/** How a finished submission ended. */
function Outcome({ submission }: { submission: Submission }) {
  const { payment, declined, cancelled, offer, revisedOffer } = submission;
  if (payment) {
    return (
      <OutcomeSection title="Payment" status="Paid" color="success">
        <ValueRow label="Amount" value={formatPkr(payment.amount)} />
        <ValueRow label="Date" value={formatDate(payment.paidAt)} />
        <ValueRow label="Paid to" value={`${payment.bankName}, ending ${payment.accountLast4}`} />
        <ValueRow label="Transfer reference" value={payment.transferReference} />
      </OutcomeSection>
    );
  }
  if (declined) {
    const isRevised = declined.offer === 'revised';
    const amount = isRevised ? revisedOffer?.amount : offer?.amount;
    return (
      <OutcomeSection title={isRevised ? 'Revised offer' : 'Offer'} status="Declined">
        {amount === undefined ? null : (
          <ValueRow label={isRevised ? 'Revised offer' : 'Offer'} value={formatPkr(amount)} />
        )}
        <ValueRow label="Declined on" value={formatDate(declined.at)} />
        {declined.reason ? <ValueRow label="Your reason" value={declined.reason} /> : null}
      </OutcomeSection>
    );
  }
  if (cancelled) {
    return (
      <OutcomeSection title="Pickup" status="Cancelled">
        <ValueRow label="Cancelled on" value={formatDate(cancelled.at)} />
        <ValueRow label="Charge" value="None" />
      </OutcomeSection>
    );
  }
  return null;
}

type OutcomeSectionProps = {
  title: string;
  status: string;
  color?: ColorName;
  children: ReactNode;
};

function OutcomeSection({
  title,
  status,
  color = 'textSecondary',
  children,
}: OutcomeSectionProps) {
  return (
    <View style={[styles.section, styles.outcome]}>
      <View style={styles.heading}>
        <AppText variant="section" weight="semibold" accessibilityRole="header">
          {title}
        </AppText>
        <AppText weight="medium" color={color}>
          {status}
        </AppText>
      </View>
      <View>{children}</View>
    </View>
  );
}

type CancelSheetProps = {
  submission: Submission;
  error?: string;
  loading: boolean;
  onCancel: () => void;
  onClose: () => void;
};

function CancelSheet({ submission, error, loading, onCancel, onClose }: CancelSheetProps) {
  const price = getAgreedPrice(submission);
  const device = deviceWords[submission.device.category];
  return (
    <BottomSheet
      visible
      title="Cancel this pickup?"
      onClose={() => {
        if (!loading) onClose();
      }}
      actions={
        <>
          {error ? <FieldMessage tone="error" text={error} /> : null}
          <Button label="Cancel pickup" onPress={onCancel} loading={loading} />
          <Button label="Keep pickup" variant="text" onPress={onClose} disabled={loading} />
        </>
      }
    >
      <AppText color="textSecondary">
        There is no charge and you keep your {device}.
        {price === undefined ? '' : ` Your offer of ${formatPkr(price)} closes.`}
      </AppText>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  device: { flexDirection: 'row', alignItems: 'center', gap: spacing.l },
  photo: {
    width: 112,
    height: 96,
    borderRadius: radius.photo,
    backgroundColor: colors.surface,
  },
  deviceText: { flex: 1, minWidth: 0 },
  section: { borderTopWidth: 1, borderTopColor: colors.border },
  statusActive: { paddingTop: 20, gap: spacing.l },
  statusFinished: { paddingTop: spacing.l, gap: spacing.m },
  outcome: { paddingTop: spacing.l, gap: spacing.xs },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.m,
  },
  question: { marginVertical: -10 },
  cancel: { alignItems: 'center' },
});
