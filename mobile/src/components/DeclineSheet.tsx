import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { AppText } from './AppText';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { FieldMessage } from './FieldMessage';
import { RowGroup, SelectRow } from './ListRow';

const declineReasons = ['Price is too low', 'I will repair it', 'Another reason'];

type DeclineSheetProps = {
  title: string;
  /** What happens after declining. */
  text: string;
  error?: string;
  loading: boolean;
  onDecline: (reason?: string) => void;
  onClose: () => void;
};

/** Asks before a first or revised offer is declined. */
export function DeclineSheet({
  title,
  text,
  error,
  loading,
  onDecline,
  onClose,
}: DeclineSheetProps) {
  const [reason, setReason] = useState<string>();
  return (
    <BottomSheet
      visible
      title={title}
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
      <AppText color="textSecondary">{text}</AppText>
      <View style={styles.reasons}>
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

const styles = StyleSheet.create({ reasons: { gap: spacing.xs } });
