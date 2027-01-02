import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import type { IconName } from '@/components/Icon';
import { RowGroup, ValueRow } from '@/components/ListRow';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusLabel, type StatusTone } from '@/components/StatusLabel';
import { TabScreen } from '@/components/TabScreen';
import { colors, radius, spacing } from '@/theme';
import type { VisitProgress } from '@/types/verification';
import { formatPkr } from '@/utils/formatPkr';

import { getFirstName } from './names';
import { backToPickups } from './navigation';

type IntroProps = { status: string; tone: StatusTone; icon: IconName; title: string; text: string };

/** The coloured status, title and text at the top of every step after the checklist. */
export function StepIntro({ status, tone, icon, title, text }: IntroProps) {
  return (
    <View style={styles.intro}>
      <StatusLabel label={status} tone={tone} icon={icon} size="agent" />
      <AppText variant="title" weight="semibold" accessibilityRole="header">
        {title}
      </AppText>
      <AppText>{text}</AppText>
    </View>
  );
}

export function LargePrice({ label, amount, note }: { label: string; amount: number; note?: string }) {
  return (
    <View>
      <AppText>{label}</AppText>
      <AppText variant="price" weight="semibold" tabular>
        {formatPkr(amount)}
      </AppText>
      {note ? <AppText tabular>{note}</AppText> : null}
    </View>
  );
}

/** The customer said no to the revised offer, and the agent still holds the device. */
export function ReturnDevice({ visit, footer }: { visit: VisitProgress; footer: ReactNode }) {
  const { stop, revisedOffer } = visit;
  const price = revisedOffer ? ` of ${formatPkr(revisedOffer.amount)}` : '';
  return (
    <TabScreen
      header={<ScreenHeader size="agent" title={stop.deviceName} onBack={backToPickups} />}
      gap={12}
      footer={footer}
    >
      <StepIntro
        status="Customer declined"
        tone="error"
        icon="alert"
        title="Return the device"
        text={`${getFirstName(stop.customerName)} declined the revised offer${price}. Hand the device back before you leave.`}
      />
      {revisedOffer?.photo ? (
        <Image
          source={revisedOffer.photo}
          accessibilityLabel={`Your photo of the ${stop.deviceName}`}
          style={styles.photo}
        />
      ) : null}
      <RowGroup>
        <ValueRow label="Return" value={stop.deviceName} size="agent" />
        <ValueRow label="Give back to" value={stop.customerName} size="agent" />
        <ValueRow label="Charge to customer" value="None" size="agent" />
        <ValueRow label="Payment" value="None" size="agent" />
      </RowGroup>
    </TabScreen>
  );
}

/** The visit has ended. Shows what happens now and where to go next. */
export function VisitEnd({ visit }: { visit: VisitProgress }) {
  const { stop, next, totalCount } = visit;
  return (
    <TabScreen
      header={<ScreenHeader size="agent" title={stop.deviceName} onBack={backToPickups} />}
      gap={12}
      footer={<Button label="Back to pickups" size="agent" onPress={backToPickups} />}
    >
      <StepIntro {...describeEnd(visit)} icon="check" />
      <View style={styles.next}>
        {next ? (
          <>
            <AppText weight="semibold" tabular>
              Next pickup, {next.number} of {totalCount}
            </AppText>
            <AppText variant="title" weight="semibold">
              {next.area}
            </AppText>
            <AppText tabular>
              {next.deviceName}, {next.timeWindow}
            </AppText>
          </>
        ) : (
          <AppText weight="semibold">No pickups left today</AppText>
        )}
      </View>
    </TabScreen>
  );
}

function describeEnd({
  step,
  stop,
  agreedPrice,
  answerHours,
}: VisitProgress): Omit<IntroProps, 'icon'> {
  const { customerName } = stop;
  if (step === 'collected') {
    const payment = agreedPrice === null ? 'The payment' : formatPkr(agreedPrice);
    return {
      status: 'Collected',
      tone: 'success',
      title: 'Handover confirmed',
      text: `${payment} will be sent to ${customerName} by bank transfer.`,
    };
  }
  if (step === 'returned') {
    return {
      status: 'Device returned',
      tone: 'default',
      title: 'Pickup closed',
      text: 'No payment will be sent. The customer sees this pickup as declined.',
    };
  }
  const firstName = getFirstName(customerName);
  if (step === 'leftWithoutReply') {
    return {
      status: 'Left without a reply',
      tone: 'default',
      title: 'Visit closed',
      text: `The device stays with ${firstName}. They can answer the revised offer for ${answerHours} hours. If they approve it, they book a new pickup.`,
    };
  }
  if (step === 'notAvailable') {
    return {
      status: 'Customer not available',
      tone: 'default',
      title: 'Visit closed',
      text: `${firstName} keeps the accepted offer and is asked to choose a new time.`,
    };
  }
  return {
    status: `Device stays with ${firstName}`,
    tone: 'default',
    title: 'Visit closed',
    text: 'The offer and pickup are cancelled, and no payment will be sent. The customer sees the device as under review.',
  };
}

const styles = StyleSheet.create({
  intro: { gap: spacing.s },
  photo: {
    width: '100%',
    height: 132,
    borderRadius: radius.photo,
    backgroundColor: colors.surface,
  },
  next: { paddingTop: spacing.l, borderTopWidth: 1, borderTopColor: colors.border },
});
