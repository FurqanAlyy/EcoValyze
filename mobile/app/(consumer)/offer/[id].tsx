import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { FormScreen } from '@/components/FormScreen';
import { RowGroup, SelectRow } from '@/components/ListRow';
import { ScreenTitle } from '@/components/ScreenTitle';
import { SellHeader } from '@/components/SellHeader';
import { useOffer } from '@/hooks/useOffer';
import { goHome } from '@/sell/navigation';
import { colors, spacing } from '@/theme';
import type { Assessment, DeviceCategory, Offer } from '@/types/submission';
import { formatAmount, formatPkr } from '@/utils/formatPkr';
import { formatDateTime } from '@/utils/pakistanTime';
import { getSubmissionName } from '@/utils/submissions';

const declineReasons = ['Price is too low', 'I will repair it', 'Another reason'];
const deviceWords: Record<DeviceCategory, string> = {
  smartphone: 'phone',
  laptop: 'laptop',
  tablet: 'tablet',
};

export default function OfferScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { content, sending, error, load, clearError, accept, decline, renew } = useOffer(id);
  const [declining, setDeclining] = useState(false);
  // Everything is saved, so leaving needs no warning.
  const header = <SellHeader step={4} onBack={() => router.back()} onClose={goHome} />;

  if (content.status === 'error') return <ConnectionError onRetry={load} />;
  if (content.status === 'loading') {
    return (
      <FormScreen header={header} topSpacing={20}>
        <ActivityIndicator color={colors.text} accessibilityLabel="Loading your offer" />
      </FormScreen>
    );
  }
  if (content.status === 'expired') {
    return (
      <FormScreen
        header={header}
        topSpacing={20}
        footer={
          <>
            {error ? <FieldMessage tone="error" text={error} /> : null}
            <Button label="Get a new offer" onPress={renew} loading={sending === 'renew'} />
          </>
        }
      >
        <ScreenTitle
          title="Offer expired"
          description="Prices change with material rates. Get a new offer for the same device."
        />
      </FormScreen>
    );
  }

  const { submission, offer } = content;
  return (
    <>
      <FormScreen
        header={header}
        topSpacing={20}
        gap={20}
        footer={
          <>
            {error && !declining ? <FieldMessage tone="error" text={error} /> : null}
            <Button
              label="Accept offer"
              onPress={accept}
              loading={sending === 'accept'}
              disabled={sending !== null}
            />
            <Button
              label="Decline"
              variant="text"
              onPress={() => {
                clearError();
                setDeclining(true);
              }}
              disabled={sending !== null}
            />
          </>
        }
      >
        <View style={styles.section}>
          <AppText color="textSecondary" accessibilityRole="header">
            Our offer for your {getSubmissionName(submission)}
          </AppText>
          <AppText variant="price" weight="semibold" tabular>
            {formatPkr(offer.amount)}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            The final price is confirmed at pickup.
          </AppText>
          <AppText variant="caption" color="textSecondary" tabular>
            Valid until {formatDateTime(offer.expiresAt)}
          </AppText>
        </View>
        <Breakdown offer={offer} />
        {submission.assessment ? <Repairability assessment={submission.assessment} /> : null}
      </FormScreen>
      {declining ? (
        <DeclineSheet
          device={deviceWords[submission.device.category]}
          error={error}
          loading={sending === 'decline'}
          onDecline={decline}
          onClose={() => setDeclining(false)}
        />
      ) : null}
    </>
  );
}

function Breakdown({ offer }: { offer: Offer }) {
  const { breakdown, amount, ratesUpdatedAt } = offer;
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <AppText
          variant="section"
          weight="semibold"
          accessibilityRole="header"
          style={styles.shrink}
        >
          How we got this price
        </AppText>
        <View style={styles.question}>
          <Button
            label="Ask a question"
            variant="link"
            onPress={() => router.push('/assistant')}
          />
        </View>
      </View>
      <View>
        <PriceRow label="Recoverable materials" value={formatAmount(breakdown.recoverableMaterials)} />
        <PriceRow label="Condition" value={formatAmount(breakdown.condition)} />
        <PriceRow
          label="Collection and processing"
          value={formatAmount(breakdown.collectionAndProcessing)}
        />
        <PriceRow label="Platform margin" value={formatAmount(breakdown.platformMargin)} />
        <PriceRow label="Offer" value={formatPkr(amount)} isTotal />
      </View>
      <AppText variant="caption" color="textSecondary" tabular>
        Material rates updated {formatDateTime(ratesUpdatedAt)}
      </AppText>
    </View>
  );
}

type PriceRowProps = { label: string; value: string; isTotal?: boolean };

function PriceRow({ label, value, isTotal = false }: PriceRowProps) {
  const weight = isTotal ? 'semibold' : 'regular';
  return (
    <View accessible style={[styles.priceRow, isTotal && styles.total]}>
      <AppText weight={weight} style={styles.shrink}>
        {label}
      </AppText>
      <AppText weight={weight} tabular>
        {value}
      </AppText>
    </View>
  );
}

/** Information only. The app does not offer repairs. */
function Repairability({ assessment }: { assessment: Assessment }) {
  const { repairabilityScore: score, recommendation } = assessment;
  if (score === undefined) return null;
  return (
    <View style={styles.repair}>
      <View style={styles.heading}>
        <AppText variant="section" weight="semibold" accessibilityRole="header">
          Repairability
        </AppText>
        <AppText variant="section" weight="semibold" tabular accessibilityLabel={`${score} out of 100`}>
          {score}/100
        </AppText>
      </View>
      <View style={styles.bar}>
        <View style={[styles.barFill, { width: `${score}%` }]} />
      </View>
      {recommendation ? (
        <AppText variant="caption" color="textSecondary">
          {recommendation}
        </AppText>
      ) : null}
    </View>
  );
}

type DeclineSheetProps = {
  device: string;
  error?: string;
  loading: boolean;
  onDecline: (reason?: string) => void;
  onClose: () => void;
};

function DeclineSheet({ device, error, loading, onDecline, onClose }: DeclineSheetProps) {
  const [reason, setReason] = useState<string>();
  return (
    <BottomSheet
      visible
      title="Decline this offer?"
      onClose={() => {
        if (!loading) onClose();
      }}
      actions={
        <>
          {error ? <FieldMessage tone="error" text={error} /> : null}
          <Button label="Decline offer" onPress={() => onDecline(reason)} loading={loading} />
          <Button label="Go back" variant="text" onPress={onClose} disabled={loading} />
        </>
      }
    >
      <AppText color="textSecondary">
        You keep your {device} and this offer closes. You can value it again at any time.
      </AppText>
      <View style={styles.section}>
        <AppText variant="caption" color="textSecondary">
          Reason (optional)
        </AppText>
        <View accessibilityRole="radiogroup" accessibilityLabel="Reason (optional)">
          <RowGroup borderBottom>
            {declineReasons.map((option) => (
              <SelectRow
                key={option}
                label={option}
                selected={option === reason}
                // A second tap removes it, because a reason is optional.
                onPress={() => setReason(option === reason ? undefined : option)}
              />
            ))}
          </RowGroup>
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.xs },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.m,
  },
  question: { marginVertical: -10 },
  shrink: { flexShrink: 1 },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.m,
    paddingVertical: 7,
  },
  total: { borderTopWidth: 1, borderTopColor: colors.text },
  repair: {
    gap: spacing.s,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bar: { height: 4, backgroundColor: colors.border },
  barFill: { height: 4, backgroundColor: colors.text },
});
