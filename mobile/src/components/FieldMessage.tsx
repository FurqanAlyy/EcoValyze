import { StyleSheet, View } from 'react-native';

import { controlSizes, type ColorName, type ControlSize } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type FieldMessageProps = {
  text: string;
  tone: 'error' | 'success';
  size?: ControlSize;
};

const tones: Record<FieldMessageProps['tone'], { icon: IconName; color: ColorName }> = {
  error: { icon: 'alert', color: 'error' },
  success: { icon: 'check', color: 'success' },
};

/** The message under a field, or above a button when it is about the whole form. */
export function FieldMessage({ text, tone, size = 'consumer' }: FieldMessageProps) {
  const isAgent = size === 'agent';
  const { icon, color } = tones[tone];
  return (
    <View
      accessible
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={styles.message}
    >
      <Icon name={icon} size={controlSizes[size].icon} color={color} />
      <AppText
        variant={isAgent ? 'body' : 'caption'}
        weight={isAgent ? 'semibold' : 'regular'}
        color={color}
        style={styles.text}
      >
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  message: { flexDirection: 'row', gap: 6 },
  text: { flex: 1 },
});
