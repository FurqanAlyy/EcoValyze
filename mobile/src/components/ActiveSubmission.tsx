import { Image, Pressable, StyleSheet, View } from 'react-native';

import { colors, pressedOpacity, radius, spacing } from '@/theme';
import type { ListedSubmission } from '@/types/submission';
import { formatPkr } from '@/utils/formatPkr';
import {
  getAgreedPrice,
  getSubmissionName,
  getSubmissionProgress,
  progressStepCount,
} from '@/utils/submissions';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { ProgressSteps } from './ProgressSteps';

type ActiveSubmissionProps = {
  submission: ListedSubmission;
  onPress: () => void;
};

export function ActiveSubmission({ submission, onPress }: ActiveSubmissionProps) {
  const progress = getSubmissionProgress(submission);
  const price = getAgreedPrice(submission);
  const photo = submission.photos.find(({ type }) => type === 'front') ?? submission.photos[0];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {photo ? <Image source={photo.image} accessible={false} style={styles.photo} /> : null}
      <View style={styles.details}>
        <View style={styles.heading}>
          <AppText weight="semibold" style={styles.shrink}>
            {getSubmissionName(submission)}
          </AppText>
          {price === undefined ? null : (
            <AppText weight="semibold" tabular style={styles.price}>
              {formatPkr(price)}
            </AppText>
          )}
        </View>
        <ProgressSteps total={progressStepCount} completed={progress.completedSteps} />
        <View>
          <AppText>{progress.title}</AppText>
          <AppText variant="caption" color="textSecondary">
            {progress.detail}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

type RevisedOfferAlertProps = { amount: number; onPress: () => void };

export function RevisedOfferAlert({ amount, onPress }: RevisedOfferAlertProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.alert, pressed && styles.pressed]}
    >
      <Icon name="alert" color="warning" />
      <View style={styles.alertText}>
        <AppText weight="semibold" tabular>
          Revised offer: {formatPkr(amount)}
        </AppText>
        <AppText variant="caption" color="textSecondary">
          Your approval is needed
        </AppText>
      </View>
      <Icon name="chevronRight" size={20} color="textSecondary" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: pressedOpacity },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.photo,
    overflow: 'hidden',
  },
  photo: { width: '100%', height: 104, backgroundColor: colors.surface },
  details: { padding: spacing.l, gap: spacing.m },
  heading: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.m },
  shrink: { flexShrink: 1 },
  price: { flexShrink: 0 },
  alert: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    paddingVertical: spacing.s,
    paddingLeft: spacing.l,
    paddingRight: spacing.m,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.photo,
  },
  alertText: { flex: 1 },
});
