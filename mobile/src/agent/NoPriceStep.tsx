import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FieldMessage } from '@/components/FieldMessage';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusLabel } from '@/components/StatusLabel';
import { TabScreen } from '@/components/TabScreen';
import { TextField } from '@/components/TextField';
import { spacing } from '@/theme';
import type { NoPriceReason } from '@/types/verification';

import { maxTextLength, type StepProps } from './ChecklistStep';
import { getFirstName } from './names';
import { PhotoEvidence } from './PhotoEvidence';

/** Not in the design. No price is shown, because a person has to look at the device first. */
export function NoPriceStep({
  visit,
  draftState,
  reason,
  error,
  sending,
  onBack,
  onClose,
}: StepProps & { reason: NoPriceReason; onClose: () => void }) {
  const { draft, setNotes } = draftState;
  const [tried, setTried] = useState(false);
  const isMissing = draft.notes.trim() === '';
  const hasPhoto = draft.photos.length > 0;
  const name = getFirstName(visit.stop.customerName);

  function close() {
    setTried(true);
    if (!isMissing && hasPhoto) onClose();
  }

  return (
    <TabScreen
      header={
        <ScreenHeader
          size="agent"
          title={visit.stop.deviceName}
          onBack={() => {
            if (!sending) onBack();
          }}
        />
      }
      gap={12}
      footer={
        <>
          {error ? <FieldMessage tone="error" text={error} size="agent" /> : null}
          <Button label="Close visit" size="agent" onPress={close} loading={sending} />
          <Button
            label="Back to checklist"
            variant="text"
            size="agent"
            onPress={onBack}
            disabled={sending}
          />
        </>
      }
    >
      <View style={styles.section}>
        <StatusLabel label="Do not take the device" tone="warning" icon="alert" size="agent" />
        <AppText variant="title" weight="semibold" accessibilityRole="header">
          {reason === 'differentModel' ? 'Different model' : 'No price can be made'}
        </AppText>
        <AppText>
          Leave the device with {name}. Closing the visit cancels the offer and the pickup. A person
          then checks what you found.
        </AppText>
      </View>
      <PhotoEvidence
        state={draftState}
        disabled={sending}
        error={tried && !hasPhoto ? 'Add a photo before closing.' : undefined}
      />
      <TextField
        label="What you found, for the office"
        value={draft.notes}
        onChangeText={setNotes}
        error={tried && isMissing ? 'Write what you found before closing.' : undefined}
        maxLength={maxTextLength}
        multiline
        size="agent"
      />
    </TabScreen>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.s } });
