import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ChoiceSheet } from '@/components/ChoiceSheet';
import { FieldMessage } from '@/components/FieldMessage';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TabScreen } from '@/components/TabScreen';
import { TextField } from '@/components/TextField';
import { spacing } from '@/theme';
import type { CheckId, DeviceCheck, VisitProgress } from '@/types/verification';

import { CheckRow } from './CheckRow';
import { PhotoEvidence } from './PhotoEvidence';
import type { VisitDraftState } from './useVisitDraft';
import type { VisitDraft } from './visitDraft';

export const maxTextLength = 300;

export type StepProps = {
  visit: VisitProgress;
  draftState: VisitDraftState;
  error?: string;
  sending: boolean;
  onBack: () => void;
};

/** The list and one photo decide whether the agent can go on, never the app alone. */
export function ChecklistStep({
  visit,
  draftState,
  error,
  sending,
  onBack,
  onContinue,
}: StepProps & { onContinue: () => void }) {
  const { checks, stop } = visit;
  const { draft, setAnswer, setNotes } = draftState;
  const [choosing, setChoosing] = useState<CheckId>();
  const openCheck = checks.find(({ id }) => id === choosing);
  const progress = getProgress(checks, draft);
  const chosen = openCheck && draft.answers[openCheck.id];

  return (
    <>
      <TabScreen
        header={<ScreenHeader size="agent" title={stop.deviceName} onBack={onBack} />}
        gap={12}
        footer={
          <>
            {error ? <FieldMessage tone="error" text={error} size="agent" /> : null}
            {progress.left ? (
              <AppText
                weight="semibold"
                tabular
                accessibilityLiveRegion="polite"
                style={styles.left}
              >
                {progress.left}
              </AppText>
            ) : null}
            <Button
              label={progress.action}
              size="agent"
              onPress={onContinue}
              disabled={progress.left !== undefined}
              loading={sending}
            />
          </>
        }
      >
        <View style={styles.title}>
          <AppText variant="title" weight="semibold" accessibilityRole="header">
            Verify device
          </AppText>
          <AppText variant="section" weight="semibold" tabular>
            {progress.answered} of {checks.length} checked
          </AppText>
        </View>
        <View style={styles.list}>
          {checks.map((check) => (
            <CheckRow
              key={check.id}
              check={check}
              answer={draft.answers[check.id]}
              disabled={sending}
              onMatch={() => setAnswer(check.id, { result: 'match' })}
              onDiffers={() => setChoosing(check.id)}
            />
          ))}
        </View>
        <PhotoEvidence state={draftState} disabled={sending} />
        <TextField
          label="Notes (optional)"
          placeholder="Anything the office should know"
          value={draft.notes}
          onChangeText={setNotes}
          maxLength={maxTextLength}
          size="agent"
        />
      </TabScreen>
      {openCheck ? (
        <ChoiceSheet
          title={`${openCheck.name}: actual condition`}
          closeLabel="Close condition list"
          choices={openCheck.actualConditions.map(({ label }) => label)}
          value={
            openCheck.actualConditions.find(
              ({ id }) => chosen?.result === 'differs' && id === chosen.actualId,
            )?.label ?? ''
          }
          onChoose={(label) => {
            const actual = openCheck.actualConditions.find((item) => item.label === label);
            if (actual) setAnswer(openCheck.id, { result: 'differs', actualId: actual.id });
            setChoosing(undefined);
          }}
          onClose={() => setChoosing(undefined)}
        />
      ) : null}
    </>
  );
}

type Progress = {
  answered: number;
  /** Such as "3 items and 1 photo left". Undefined when nothing is missing. */
  left?: string;
  action: 'Confirm handover' | 'Revise offer' | 'Continue without a price';
};

function getProgress(checks: DeviceCheck[], { answers, photos }: VisitDraft): Progress {
  const answered = checks.filter(({ id }) => answers[id]).length;
  const changesPrice = checks.some(({ id, actualConditions }) => {
    const answer = answers[id];
    return (
      answer?.result === 'differs' &&
      actualConditions.some((actual) => actual.id === answer.actualId && actual.changesPrice)
    );
  });
  // No price can be made for another model, so the other checks are not needed.
  const isOtherDevice = answers.model?.result === 'differs';
  const count = isOtherDevice ? 0 : checks.length - answered;
  const missing = [
    count > 0 ? `${count} ${count === 1 ? 'item' : 'items'}` : undefined,
    photos.length === 0 ? '1 photo' : undefined,
  ].filter(Boolean);
  return {
    answered,
    left: missing.length > 0 ? `${missing.join(' and ')} left` : undefined,
    action: isOtherDevice
      ? 'Continue without a price'
      : changesPrice
        ? 'Revise offer'
        : 'Confirm handover',
  };
}

const styles = StyleSheet.create({
  title: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: spacing.m,
  },
  list: { marginTop: -spacing.xs },
  left: { textAlign: 'center', paddingBottom: spacing.xs },
});
