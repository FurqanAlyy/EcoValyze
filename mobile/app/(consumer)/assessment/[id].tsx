import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { FormScreen } from '@/components/FormScreen';
import { NavigationRow, RowGroup } from '@/components/ListRow';
import { ModelSheet } from '@/components/ModelSheet';
import { ScreenTitle } from '@/components/ScreenTitle';
import { SellHeader } from '@/components/SellHeader';
import { useManualReview } from '@/hooks/useAssessmentChange';
import { useSubmission } from '@/hooks/useSubmission';
import { goHome } from '@/sell/navigation';
import { colors, radius, spacing } from '@/theme';
import type { Assessment, Submission } from '@/types/submission';
import {
  countPhotos,
  getModel,
  getModelName,
  getSubmissionName,
  hasResult,
} from '@/utils/submissions';

export default function AssessmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { content, load, setSubmission } = useSubmission(id);

  if (content.status === 'error') return <ConnectionError onRetry={load} />;
  if (content.status === 'loading') {
    return (
      <FormScreen header={<Header />} topSpacing={20}>
        <ActivityIndicator color={colors.text} accessibilityLabel="Loading your result" />
      </FormScreen>
    );
  }
  const { submission } = content;
  if (submission.status !== 'submitted') return <Redirect href="/home" />;
  if (!hasResult(submission)) {
    return <Redirect href={{ pathname: '/checking/[id]', params: { id } }} />;
  }
  return <Result submission={submission} onChange={setSubmission} />;
}

/** The submission is already saved, so leaving goes to Home without a warning. */
function Header() {
  return <SellHeader step={3} onBack={goHome} onClose={goHome} />;
}

type ResultProps = { submission: Submission; onChange: (submission: Submission) => void };

function Result({ submission, onChange }: ResultProps) {
  const [choosing, setChoosing] = useState(false);
  const { id, assessment, photos } = submission;
  const model = getModel(submission);
  const photo = photos.find(({ type }) => type === 'front') ?? photos[0];
  const openModels = () => setChoosing(true);

  return (
    <>
      <FormScreen
        header={<Header />}
        topSpacing={20}
        gap={16}
        footer={
          model ? (
            <Button
              label="See offer"
              onPress={() => router.push({ pathname: '/offer/[id]', params: { id } })}
            />
          ) : (
            <Button label="Choose from model list" onPress={openModels} />
          )
        }
      >
        {photo ? (
          <Image
            source={photo.image}
            accessibilityLabel={`Your photo of the ${getSubmissionName(submission)}`}
            style={styles.photo}
          />
        ) : null}
        {model && assessment ? (
          <>
            <View style={styles.section}>
              <AppText variant="title" weight="semibold" accessibilityRole="header">
                {getModelName(model)}
              </AppText>
              <AppText color="textSecondary" tabular>
                {assessment.chosenModel
                  ? `Model chosen by you, ${countPhotos(submission)} kept`
                  : `${assessment.suggestion?.confidence}% confidence, from your ${countPhotos(submission)}`}
              </AppText>
              <Button label="Not correct? Change model" variant="link" onPress={openModels} />
            </View>
            <Damage assessment={assessment} />
            <AppText variant="caption" color="textSecondary">
              Photos cannot show internal faults. The agent checks the battery, charging port and
              speakers at pickup.
            </AppText>
          </>
        ) : (
          <NotIdentified id={id} />
        )}
      </FormScreen>
      {choosing ? (
        <ModelSheet
          submission={submission}
          onClose={() => setChoosing(false)}
          onChosen={(changed) => {
            setChoosing(false);
            onChange(changed);
          }}
        />
      ) : null}
    </>
  );
}

function Damage({ assessment }: { assessment: Assessment }) {
  const { visibleDamage, undamagedParts } = assessment;
  return (
    <View style={styles.section}>
      <AppText variant="section" weight="semibold" accessibilityRole="header">
        Visible damage
      </AppText>
      {visibleDamage.length === 0 ? (
        <AppText>No damage seen in your photos.</AppText>
      ) : (
        <RowGroup>
          {visibleDamage.map(({ title, detail }) => (
            <DamageRow key={`${title}, ${detail}`} title={title} detail={detail} />
          ))}
          {undamagedParts.map((part) => (
            <DamageRow key={part} title={part} detail="No damage seen" />
          ))}
        </RowGroup>
      )}
    </View>
  );
}

function DamageRow({ title, detail }: { title: string; detail: string }) {
  return (
    <View accessible style={styles.damageRow}>
      <AppText style={styles.shrink}>{title}</AppText>
      <AppText color="textSecondary" style={styles.detail}>
        {detail}
      </AppText>
    </View>
  );
}

function NotIdentified({ id }: { id: string }) {
  const review = useManualReview(id);
  return (
    <>
      <ScreenTitle
        title="We could not identify this model"
        description="Your photos are kept. Choose the model yourself, or try one of these."
      />
      <RowGroup borderTop borderBottom>
        <NavigationRow
          title="Retake photos"
          caption="Include the back and any model label"
          onPress={() => router.push({ pathname: '/retake/[id]', params: { id } })}
          minHeight={64}
        />
        <NavigationRow
          title="Send for manual review"
          caption="A person checks your photos"
          onPress={review.request}
          loading={review.loading}
          minHeight={64}
        />
      </RowGroup>
      {review.error ? <FieldMessage tone="error" text={review.error} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  photo: {
    width: '100%',
    height: 200,
    borderRadius: radius.photo,
    backgroundColor: colors.surface,
  },
  section: { gap: spacing.xs },
  damageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.l,
    paddingVertical: 10,
  },
  shrink: { flexShrink: 1 },
  detail: { flexShrink: 1, textAlign: 'right' },
});
