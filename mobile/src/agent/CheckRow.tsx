import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, controlSizes, pressedOpacity, radius, spacing } from '@/theme';
import type { CheckAnswer, DeviceCheck } from '@/types/verification';

type CheckRowProps = {
  check: DeviceCheck;
  /** Undefined until the agent chooses. Nothing is chosen for them. */
  answer?: CheckAnswer;
  disabled: boolean;
  onMatch: () => void;
  onDiffers: () => void;
};

export function CheckRow({ check, answer, disabled, onMatch, onDiffers }: CheckRowProps) {
  const actual =
    answer?.result === 'differs'
      ? check.actualConditions.find(({ id }) => id === answer.actualId)?.label
      : undefined;
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <AppText weight="semibold">{check.name}</AppText>
        <AppText>{check.declared}</AppText>
        {actual ? (
          <AppText weight="semibold" color="warning">
            Actual: {actual}
          </AppText>
        ) : null}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={check.name} style={styles.choices}>
        <Choice
          label="Match"
          name={check.name}
          selected={answer?.result === 'match'}
          selectedColor={colors.primary}
          disabled={disabled}
          onPress={onMatch}
        />
        <Choice
          label="Differs"
          name={check.name}
          selected={answer?.result === 'differs'}
          selectedColor={colors.warning}
          disabled={disabled}
          onPress={onDiffers}
        />
      </View>
    </View>
  );
}

type ChoiceProps = {
  label: string;
  name: string;
  selected: boolean;
  selectedColor: string;
  disabled: boolean;
  onPress: () => void;
};

function Choice({ label, name, selected, selectedColor, disabled, onPress }: ChoiceProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={`${name}: ${label}`}
      accessibilityState={{ checked: selected, disabled }}
      style={({ pressed }) => [
        styles.choice,
        selected && { backgroundColor: selectedColor, borderColor: selectedColor },
        pressed && styles.pressed,
      ]}
    >
      <AppText weight="semibold" color={selected ? 'onPrimary' : 'text'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.s,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  // With large text the buttons move below the name.
  text: { flex: 1, minWidth: 120 },
  choices: { flexDirection: 'row', gap: spacing.s },
  choice: {
    minWidth: 76,
    minHeight: controlSizes.agent.textButton,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    borderWidth: 1.5,
    borderColor: colors.textSecondary,
    borderRadius: radius.control,
    backgroundColor: colors.background,
  },
  pressed: { opacity: pressedOpacity },
});
