import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CheckSteps } from '@/components/CheckSteps';
import { FieldMessage } from '@/components/FieldMessage';
import { FormScreen } from '@/components/FormScreen';
import { Icon } from '@/components/Icon';
import { PhotoStrip } from '@/components/PhotoStrip';
import { ScreenTitle } from '@/components/ScreenTitle';
import { SellHeader } from '@/components/SellHeader';
import { useManualReview } from '@/hooks/useAssessmentChange';
import { useAssessmentCheck } from '@/hooks/useAssessmentCheck';
import { goHome } from '@/sell/navigation';
import { spacing } from '@/theme';

const problems = {
  timedOut: {
    title: 'This is taking too long',
    description:
      'Your photos are kept. Check your connection and try again, or ask a person to look at them.',
  },
  noConnection: {
    title: 'We could not connect',
    description: 'Your photos are kept. Check your internet and try again.',
  },
  failed: {
    title: 'We could not check your photos',
    description: 'Your photos are kept. Try again, or ask a person to look at them.',
  },
} as const;

/** The submission is already saved, so leaving goes to Home without a warning. */
export default function CheckingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { submission, view, retry } = useAssessmentCheck(id);
  const review = useManualReview(id);
  const problem = view === 'checking' || view === 'finished' ? null : problems[view];

  return (
    <FormScreen
      header={<SellHeader step={3} onBack={goHome} onClose={goHome} />}
      topSpacing={20}
      footer={
        problem ? (
          <>
            {review.error ? <FieldMessage tone="error" text={review.error} /> : null}
            <Button
              label="Try again"
              onPress={() => {
                review.clearError();
                retry();
              }}
              disabled={review.loading}
            />
            <Button
              label="Send for manual review"
              variant="text"
              onPress={review.request}
              loading={review.loading}
            />
          </>
        ) : view === 'finished' ? (
          <Button
            label="See result"
            onPress={() => router.replace({ pathname: '/assessment/[id]', params: { id } })}
          />
        ) : null
      }
    >
      <PhotoStrip photos={submission?.photos} />
      {problem ? (
        <View style={styles.problem}>
          <View style={styles.notFinished}>
            <Icon name="alert" size={20} color="warning" />
            <AppText variant="caption" weight="semibold" color="warning">
              Not finished
            </AppText>
          </View>
          <ScreenTitle title={problem.title} description={problem.description} />
        </View>
      ) : (
        <>
          <ScreenTitle
            title="Checking your photos"
            description="This usually takes about 15 seconds."
          />
          <CheckSteps assessment={submission?.assessment} />
        </>
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  problem: { gap: spacing.s },
  notFinished: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
