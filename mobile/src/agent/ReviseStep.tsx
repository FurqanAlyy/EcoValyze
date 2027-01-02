import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FieldMessage } from '@/components/FieldMessage';
import { RowGroup } from '@/components/ListRow';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TabScreen } from '@/components/TabScreen';
import { TextField } from '@/components/TextField';
import { colors, radius, spacing } from '@/theme';
import type { PricePreview } from '@/types/verification';
import { formatAmount, formatPkr } from '@/utils/formatPkr';

import { maxTextLength, type StepProps } from './ChecklistStep';

type ReviseStepProps = StepProps & {
  preview: Extract<PricePreview, { outcome: 'revised' }>;
  onSend: () => void;
};

/** The price comes from the server and is only shown. The agent writes the reason. */
export function ReviseStep({
  visit,
  draftState,
  preview,
  error,
  sending,
  onBack,
  onSend,
}: ReviseStepProps) {
  const { draft, setReason } = draftState;
  const [tried, setTried] = useState(false);
  const isMissing = draft.reason.trim() === '';
  const [photo] = draft.photos;

  function sendOffer() {
    setTried(true);
    if (!isMissing) onSend();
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
          <Button label="Send revised offer" size="agent" onPress={sendOffer} loading={sending} />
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
      <AppText variant="title" weight="semibold" accessibilityRole="header">
        Revised offer
      </AppText>
      <RowGroup>
        {preview.differences.map(({ id, name, declared, actual }) => (
          <View key={id} style={styles.difference}>
            <AppText variant="section" weight="semibold" accessibilityRole="header">
              {name}
            </AppText>
            <View accessible style={styles.row}>
              <AppText>Declared</AppText>
              <AppText style={styles.value}>{declared}</AppText>
            </View>
            <View accessible style={styles.row}>
              <AppText>Actual</AppText>
              <AppText weight="semibold" color="warning" style={styles.value}>
                {actual}
              </AppText>
            </View>
          </View>
        ))}
      </RowGroup>
      {photo ? (
        <Image
          source={{ uri: photo.uri }}
          accessibilityLabel="Agent photo 1, shown to the customer"
          style={styles.photo}
        />
      ) : null}
      <TextField
        label="Reason, shown to the customer"
        value={draft.reason}
        onChangeText={setReason}
        error={tried && isMissing ? 'Write a reason before sending.' : undefined}
        maxLength={maxTextLength}
        multiline
        size="agent"
      />
      <View style={styles.price}>
        <View accessible style={styles.row}>
          <AppText>Agreed offer</AppText>
          <AppText tabular>{formatAmount(preview.agreedOffer)}</AppText>
        </View>
        <View accessible style={styles.row}>
          <AppText style={styles.shrink}>Condition change, set by rate list</AppText>
          <AppText tabular>{formatAmount(preview.change)}</AppText>
        </View>
        <View accessible style={[styles.row, styles.total]}>
          <AppText variant="section" weight="semibold" style={styles.shrink}>
            Revised offer
          </AppText>
          <AppText variant="title" weight="semibold" tabular>
            {formatPkr(preview.amount)}
          </AppText>
        </View>
      </View>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  difference: { gap: spacing.xs, paddingVertical: spacing.s },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.m },
  value: { flexShrink: 1, textAlign: 'right' },
  shrink: { flexShrink: 1 },
  photo: {
    width: '100%',
    height: 132,
    borderRadius: radius.photo,
    backgroundColor: colors.surface,
  },
  price: { gap: spacing.xs },
  total: {
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: spacing.xs,
    paddingTop: spacing.s,
    borderTopWidth: 1,
    borderTopColor: colors.text,
  },
});
