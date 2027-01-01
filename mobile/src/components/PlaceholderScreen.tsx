// Temporary. Each use is replaced when its real screen is built.
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing, type ControlSize } from '@/theme';

import { ScreenHeader } from './ScreenHeader';
import { ScreenTitle } from './ScreenTitle';

type PlaceholderScreenProps = {
  title: string;
  /** Tabs have no back button. */
  showBack?: boolean;
  size?: ControlSize;
  children?: ReactNode;
};

export function PlaceholderScreen({
  title,
  showBack = false,
  size,
  children,
}: PlaceholderScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      {showBack ? <ScreenHeader onBack={() => router.back()} size={size} /> : null}
      <View
        style={[styles.content, { paddingTop: showBack ? spacing.s : insets.top + spacing.m }]}
      >
        <ScreenTitle title={title} description="This screen is not built yet." />
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.m,
  },
});
