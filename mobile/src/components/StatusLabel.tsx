import { StyleSheet, View } from 'react-native';

import type { ColorName } from '@/theme';
import { submissionStatusLabels, type SubmissionStatus } from '@/types/submission';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type StatusTone = 'success' | 'warning' | 'error' | 'neutral' | 'default';

const toneColors: Record<StatusTone, ColorName> = {
  success: 'success',
  warning: 'warning',
  error: 'error',
  neutral: 'textSecondary',
  default: 'text',
};

type StatusLabelProps = {
  /** Always visible, so colour is never the only signal. */
  label: string;
  tone: StatusTone;
  size?: 'small' | 'body' | 'agent';
  icon?: IconName;
};

export function StatusLabel({ label, tone, size = 'small', icon }: StatusLabelProps) {
  const color = toneColors[tone];
  return (
    <View style={styles.row}>
      {icon ? <Icon name={icon} size={size === 'small' ? 20 : 24} color={color} /> : null}
      <AppText
        variant={size === 'small' ? 'caption' : 'body'}
        weight={icon || size === 'agent' ? 'semibold' : 'medium'}
        color={color}
        style={styles.text}
      >
        {label}
      </AppText>
    </View>
  );
}

const submissionTones: Record<SubmissionStatus, StatusTone> = {
  submitted: 'warning',
  underReview: 'warning',
  offerAccepted: 'warning',
  pickupScheduled: 'warning',
  deviceVerified: 'warning',
  paid: 'success',
  declined: 'neutral',
  cancelled: 'neutral',
};

type SubmissionStatusLabelProps = {
  status: SubmissionStatus;
  /** Replaces the name of the status, such as "Approval needed". */
  label?: string;
  size?: 'small' | 'body';
};

/** Colours follow the submissions list: active, completed or declined. */
export function SubmissionStatusLabel({
  status,
  label = submissionStatusLabels[status],
  size,
}: SubmissionStatusLabelProps) {
  return (
    <StatusLabel label={label} tone={submissionTones[status]} size={size} />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  text: { flexShrink: 1 },
});
