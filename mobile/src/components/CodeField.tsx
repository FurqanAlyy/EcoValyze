import { useRef, type ComponentProps } from 'react';
import { StyleSheet, TextInput, View, type ViewInstance } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { FieldMessage } from './FieldMessage';
import { useActiveField } from './FieldScroll';

const codeLength = 6;

type CodeFieldProps = {
  ref?: ComponentProps<typeof TextInput>['ref'];
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onSubmitEditing?: () => void;
  error?: string;
};

/**
 * Six boxes drawn over one real input. The single input gives auto-advance, backspace, paste and
 * code autofill without any extra handling.
 */
export function CodeField({
  ref,
  label,
  value,
  onChangeText,
  onSubmitEditing,
  error,
}: CodeFieldProps) {
  const field = useRef<ViewInstance>(null);
  const activeField = useActiveField(field);
  return (
    <View ref={field} collapsable={false} style={styles.field}>
      <AppText variant="caption" color="textSecondary">
        {label}
      </AppText>
      <View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.boxes}
        >
          {Array.from({ length: codeLength }, (_, index) => {
            const isNext = index === value.length;
            return (
              <View key={index} style={[styles.box, isNext && styles.boxNext]}>
                <AppText variant="title" weight="semibold" tabular>
                  {value[index] ?? ''}
                </AppText>
                {isNext ? <View style={styles.ring} /> : null}
              </View>
            );
          })}
        </View>
        <TextInput
          ref={ref}
          value={value}
          onChangeText={(text) => onChangeText(getNextCode(value, text))}
          onFocus={activeField.onFocus}
          onBlur={activeField.onBlur}
          onSubmitEditing={onSubmitEditing}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          caretHidden
          accessibilityLabel={label}
          accessibilityHint={error ?? 'Six digits'}
          style={styles.input}
        />
      </View>
      {error ? <FieldMessage text={error} tone="error" /> : null}
    </View>
  );
}

/** Keeps digits only. A full code pasted after existing digits replaces them. */
export function getNextCode(previous: string, text: string): string {
  const digits = text.replace(/\D/g, '');
  const added = digits.startsWith(previous) ? digits.slice(previous.length) : '';
  return (added.length >= codeLength ? added : digits).slice(0, codeLength);
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  boxes: { flexDirection: 'row', gap: spacing.s },
  box: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.control,
  },
  boxNext: { borderColor: colors.text },
  ring: {
    ...StyleSheet.absoluteFill,
    borderWidth: 1,
    borderColor: colors.text,
    borderRadius: radius.control - 1,
    pointerEvents: 'none',
  },
  // The tiny font keeps the hidden text at the far left, so a tap always puts the cursor at the
  // end and backspace removes the last digit.
  input: { ...StyleSheet.absoluteFill, padding: 0, fontSize: 1, opacity: 0 },
});
