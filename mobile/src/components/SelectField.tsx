import { Keyboard, Pressable, StyleSheet, View } from 'react-native';

import {
  colors,
  controlSizes,
  pressedOpacity,
  radius,
  spacing,
  type ControlSize,
} from '@/theme';

import { AppText } from './AppText';
import { FieldMessage } from './FieldMessage';
import { Icon } from './Icon';

type SelectFieldProps = {
  label: string;
  /** Empty until something is chosen. */
  value: string;
  placeholder: string;
  error?: string;
  size?: ControlSize;
  /** Opens the list of choices. */
  onPress: () => void;
};

/** Looks like a TextField, but opens a list. */
export function SelectField({ label, value, placeholder, error, size = 'consumer', onPress }: SelectFieldProps) {
  const isAgent = size === 'agent';
  return (
    <View style={styles.field}>
      <AppText
        variant={isAgent ? 'body' : 'caption'}
        weight={isAgent ? 'semibold' : 'regular'}
        color={isAgent ? 'text' : 'textSecondary'}
      >
        {label}
      </AppText>
      <Pressable
        onPress={() => {
          // The list opens in a sheet, where the keyboard of another field has no use.
          Keyboard.dismiss();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value || placeholder}`}
        accessibilityHint={error}
        style={({ pressed }) => [
          styles.box,
          isAgent && styles.boxAgent,
          error !== undefined && styles.boxError,
          pressed && styles.pressed,
        ]}
      >
        <AppText color={value ? 'text' : 'textSecondary'} style={styles.value}>
          {value || placeholder}
        </AppText>
        <Icon name="chevronDown" color="textSecondary" />
      </Pressable>
      {error ? <FieldMessage text={error} tone="error" size={size} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  box: {
    minHeight: controlSizes.consumer.input,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    paddingLeft: 13,
    paddingRight: 11,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.control,
    backgroundColor: colors.background,
  },
  boxAgent: { minHeight: controlSizes.agent.input, borderColor: colors.textSecondary },
  boxError: { borderColor: colors.error },
  pressed: { opacity: pressedOpacity },
  value: { flex: 1 },
});
