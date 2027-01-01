import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing, type ControlSize } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

type ScreenHeaderProps = {
  onBack: () => void;
  size?: ControlSize;
  /** Such as "Step 1 of 5". */
  stepText?: string;
  onClose?: () => void;
  /** Short title on the right, used on agent screens. */
  title?: string;
  /** A link on the right, such as "Ask a question". */
  action?: ReactNode;
};

/** Adds the top safe area itself, so place it first on the screen. */
export function ScreenHeader({
  onBack,
  size = 'consumer',
  stepText,
  onClose,
  title,
  action,
}: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const isAgent = size === 'agent';
  return (
    <View style={[styles.header, { paddingTop: insets.top }]}>
      <View style={isAgent ? styles.backAgent : styles.back}>
        <IconButton
          icon="back"
          accessibilityLabel="Back"
          onPress={onBack}
          width={isAgent ? 56 : undefined}
          height={isAgent ? 52 : undefined}
        />
      </View>
      <View style={styles.right}>
        {stepText ? (
          <AppText variant="caption" color="textSecondary" tabular style={styles.text}>
            {stepText}
          </AppText>
        ) : null}
        {title ? (
          <AppText weight="semibold" tabular style={styles.text}>
            {title}
          </AppText>
        ) : null}
        {action}
        {onClose ? (
          <View style={styles.close}>
            <IconButton icon="close" accessibilityLabel="Close" onPress={onClose} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screen,
  },
  // Negative margins line the icons up with the 20px screen margin.
  back: { marginLeft: -10 },
  backAgent: { marginLeft: -16 },
  close: { marginRight: -10 },
  right: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.m,
  },
  text: { flexShrink: 1, textAlign: 'right' },
});
