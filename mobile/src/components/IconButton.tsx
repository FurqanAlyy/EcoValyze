import { Pressable, StyleSheet } from 'react-native';

import { minTouchTarget, pressedOpacity } from '@/theme';

import { Icon, type IconName } from './Icon';

type IconButtonProps = {
  icon: IconName;
  /** Required, because the button has no visible text. */
  accessibilityLabel: string;
  onPress: () => void;
  width?: number;
  height?: number;
};

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  width = minTouchTarget,
  height = minTouchTarget,
}: IconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.base, { width, height }, pressed && styles.pressed]}
    >
      <Icon name={icon} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: pressedOpacity },
});
