import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';
import type { Assessment } from '@/types/submission';

import { AppText } from './AppText';
import { TimelineMarker, type TimelineState } from './Timeline';

const stateTexts: Record<TimelineState, string> = {
  done: 'Done',
  current: 'In progress',
  upcoming: '',
};

/** The progress of a check, only as the server reports it. */
export function CheckSteps({ assessment }: { assessment?: Assessment }) {
  const steps = [
    // A submission exists only after its photos are uploaded.
    { label: 'Photos uploaded', state: 'done' },
    { label: 'Identifying the model', state: getStepState(assessment, 'identifyingModel') },
    { label: 'Checking visible damage', state: getStepState(assessment, 'checkingDamage') },
  ] as const;
  return (
    <View accessibilityLiveRegion="polite" style={styles.list}>
      {steps.map(({ label, state }) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}, ${stateTexts[state] || 'Not started'}`}
          style={styles.step}
        >
          <TimelineMarker state={state} />
          <AppText
            weight={state === 'current' ? 'semibold' : 'regular'}
            color={state === 'upcoming' ? 'textSecondary' : 'text'}
            style={styles.label}
          >
            {label}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {stateTexts[state]}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function getStepState(
  assessment: Assessment | undefined,
  step: NonNullable<Assessment['step']>,
): TimelineState {
  if (!assessment) return 'upcoming';
  if (assessment.status !== 'running') return 'done';
  if (assessment.step === step) return 'current';
  return step === 'identifyingModel' && assessment.step === 'checkingDamage' ? 'done' : 'upcoming';
}

const styles = StyleSheet.create({
  list: { gap: spacing.l },
  step: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  label: { flex: 1 },
});
