import { StyleSheet, View } from 'react-native';

import { spacing, type ControlSize } from '@/theme';

import { AppText } from './AppText';

type CenteredMessageProps = { title: string; text: string; size?: ControlSize };

/** Fills the space it is given when there is nothing to list. */
export function CenteredMessage({ title, text, size }: CenteredMessageProps) {
  return (
    <View style={styles.container}>
      <AppText
        variant="section"
        weight="semibold"
        accessibilityRole="header"
        style={styles.centered}
      >
        {title}
      </AppText>
      <AppText color={size === 'agent' ? 'text' : 'textSecondary'} style={styles.centered}>
        {text}
      </AppText>
    </View>
  );
}

/** The same on Home and My submissions. */
export function NoSubmissions() {
  return (
    <CenteredMessage
      title="No submissions yet"
      text="Value a device and it will appear here with its offer and pickup status."
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xl,
    paddingBottom: 48,
  },
  centered: { textAlign: 'center' },
});
