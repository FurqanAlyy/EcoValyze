import { useRef, useState, type ComponentProps } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
  type ViewInstance,
} from 'react-native';

import {
  colors,
  controlSizes,
  fontFamilies,
  minTouchTarget,
  pressedOpacity,
  radius,
  spacing,
  typography,
  type ControlSize,
} from '@/theme';

import { AppText } from './AppText';
import { FieldMessage } from './FieldMessage';
import { useActiveField } from './FieldScroll';
import { Icon, type IconName } from './Icon';

export type TextFieldProps = Pick<
  TextInputProps,
  | 'autoCapitalize'
  | 'autoComplete'
  | 'autoCorrect'
  | 'keyboardType'
  | 'maxLength'
  | 'onSubmitEditing'
  | 'passwordRules'
  | 'placeholder'
  | 'returnKeyType'
  | 'submitBehavior'
  | 'textContentType'
> & {
  /** For moving focus to the first field with an error. */
  ref?: ComponentProps<typeof TextInput>['ref'];
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  size?: ControlSize;
  /** Shown below the field. Replaces the success message and hint. */
  error?: string;
  /** Shown below the field when there is no error. Replaces the hint. */
  success?: string;
  hint?: string;
  icon?: IconName;
  multiline?: boolean;
  /** Hides the text and adds a Show/Hide button. */
  password?: boolean;
  /** Set both to show and hide several password fields together. */
  revealed?: boolean;
  onRevealedChange?: (revealed: boolean) => void;
};

export function TextField({
  label,
  value,
  onChangeText,
  size = 'consumer',
  error,
  success,
  hint,
  icon,
  multiline = false,
  password = false,
  revealed: sharedRevealed,
  onRevealedChange,
  ...inputProps
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const [ownRevealed, setOwnRevealed] = useState(false);
  const revealed = sharedRevealed ?? ownRevealed;
  const setRevealed = onRevealedChange ?? setOwnRevealed;
  const field = useRef<ViewInstance>(null);
  const activeField = useActiveField(field);
  const isAgent = size === 'agent';
  const restingBorder = isAgent ? colors.textSecondary : colors.border;
  const toggleText = revealed ? 'Hide' : 'Show';

  return (
    <View ref={field} collapsable={false} style={styles.field}>
      <AppText
        variant={isAgent ? 'body' : 'caption'}
        weight={isAgent ? 'semibold' : 'regular'}
        color={isAgent ? 'text' : 'textSecondary'}
      >
        {label}
      </AppText>
      <View
        testID="text-field-box"
        style={[
          styles.box,
          { minHeight: controlSizes[size].input, borderColor: error ? colors.error : restingBorder },
          multiline && styles.boxMultiline,
          focused && styles.boxFocused,
        ]}
      >
        {icon ? (
          <View style={styles.icon}>
            <Icon name={icon} color="textSecondary" />
          </View>
        ) : null}
        <TextInput
          {...(password ? { autoCapitalize: 'none', autoCorrect: false } : null)}
          {...inputProps}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => {
            setFocused(true);
            activeField.onFocus();
          }}
          onBlur={() => {
            setFocused(false);
            activeField.onBlur();
          }}
          multiline={multiline}
          secureTextEntry={password && !revealed}
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={label}
          accessibilityHint={error ?? success ?? hint}
          style={[styles.input, multiline && styles.inputMultiline]}
        />
        {password ? (
          <Pressable
            onPress={() => setRevealed(!revealed)}
            accessibilityRole="button"
            accessibilityLabel={`${toggleText} ${label.toLowerCase()}`}
            style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
          >
            <AppText weight="medium">{toggleText}</AppText>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <FieldMessage text={error} tone="error" size={size} />
      ) : success ? (
        <FieldMessage text={success} tone="success" size={size} />
      ) : hint ? (
        <AppText variant="caption" color="textSecondary">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.control,
    backgroundColor: colors.background,
  },
  boxMultiline: { minHeight: 76, alignItems: 'stretch' },
  // The designs draw a 2px outline around a focused field.
  boxFocused: {
    outlineWidth: 2,
    outlineOffset: 2,
    outlineColor: colors.text,
    outlineStyle: 'solid',
  },
  icon: { paddingLeft: 11, marginRight: -5 },
  // No line height: on iOS it pushes single-line text off centre.
  input: {
    flex: 1,
    alignSelf: 'stretch',
    minWidth: 0,
    paddingHorizontal: 13,
    paddingVertical: 0,
    fontFamily: fontFamilies.regular,
    fontSize: typography.body.fontSize,
    color: colors.text,
  },
  inputMultiline: {
    paddingVertical: 11,
    lineHeight: typography.body.lineHeight,
    textAlignVertical: 'top',
  },
  toggle: {
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.m,
    marginRight: 1,
    justifyContent: 'center',
  },
  pressed: { opacity: pressedOpacity },
});
