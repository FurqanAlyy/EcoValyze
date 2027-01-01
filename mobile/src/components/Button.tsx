import { useEffect } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';

import {
  colors,
  controlSizes,
  pressedOpacity,
  radius,
  spacing,
  type ColorName,
  type ControlSize,
  type FontWeightName,
} from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type ButtonVariant = 'primary' | 'outline' | 'text' | 'link' | 'accentLink';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ControlSize;
  icon?: IconName;
  disabled?: boolean;
  /** Shows a spinner in place of the label and blocks presses. */
  loading?: boolean;
  /** For dark backgrounds, as on onboarding. */
  onDark?: boolean;
  /** Use when the label alone is unclear, such as "Edit". */
  accessibilityLabel?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'consumer',
  icon,
  disabled = false,
  loading = false,
  onDark = false,
  accessibilityLabel = label,
}: ButtonProps) {
  useEffect(() => {
    if (loading) AccessibilityInfo.announceForAccessibility(`${accessibilityLabel}, loading`);
  }, [loading, accessibilityLabel]);

  const isLink = variant === 'link' || variant === 'accentLink';
  const contentColor = getContentColor(variant, disabled, onDark);

  return (
    <Pressable
      // Async handlers report through `loading`, so their promise is not passed on.
      onPress={() => {
        onPress();
      }}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        getContainerStyle(variant, size, disabled, onDark),
        pressed && styles.pressed,
      ]}
    >
      {/* The label stays in the layout while loading, so the size does not change. */}
      <View style={[styles.content, loading && styles.hidden]}>
        {icon ? <Icon name={icon} size={controlSizes[size].icon} color={contentColor} /> : null}
        <AppText
          variant={size === 'agent' && !isLink ? 'section' : 'body'}
          weight={getWeight(variant, size)}
          color={contentColor}
          style={[styles.label, variant === 'link' && styles.underlined]}
        >
          {label}
        </AppText>
      </View>
      {loading ? (
        <View style={styles.spinner}>
          <ActivityIndicator color={colors[contentColor]} />
        </View>
      ) : null}
    </Pressable>
  );
}

function getWeight(variant: ButtonVariant, size: ControlSize): FontWeightName {
  if (variant === 'primary' || variant === 'outline') return 'semibold';
  return variant === 'text' && size === 'agent' ? 'semibold' : 'medium';
}

function getContentColor(variant: ButtonVariant, disabled: boolean, onDark: boolean): ColorName {
  if (disabled) return 'textSecondary';
  if (variant === 'accentLink') return 'accent';
  if (variant === 'primary') return onDark ? 'text' : 'onPrimary';
  return onDark ? 'onDark' : 'text';
}

function getContainerStyle(
  variant: ButtonVariant,
  size: ControlSize,
  disabled: boolean,
  onDark: boolean,
): ViewStyle {
  const heights = controlSizes[size];
  switch (variant) {
    case 'primary': {
      const enabledColor = onDark ? colors.onDark : colors.primary;
      return {
        minHeight: heights.primaryButton,
        paddingHorizontal: spacing.l,
        backgroundColor: disabled ? colors.border : enabledColor,
      };
    }
    case 'outline':
      return {
        minHeight: heights.outlineButton,
        paddingHorizontal: spacing.l,
        borderWidth: 1.5,
        borderColor: disabled ? colors.border : colors.text,
        backgroundColor: colors.background,
      };
    case 'text':
      return { minHeight: heights.textButton };
    case 'link':
    case 'accentLink':
      return { minHeight: controlSizes.consumer.textButton, alignSelf: 'flex-start' };
  }
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s,
  },
  label: { flexShrink: 1, textAlign: 'center' },
  underlined: {
    textDecorationLine: 'underline',
    textDecorationColor: colors.textSecondary,
  },
  hidden: { opacity: 0 },
  pressed: { opacity: pressedOpacity },
  spinner: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
