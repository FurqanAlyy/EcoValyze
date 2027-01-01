import type { ReactElement, ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type RefreshControlProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme';

type TabScreenProps = {
  /** Without one, the content starts below the status bar. */
  header?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  gap?: 12 | 16 | 20 | 24;
  refreshControl?: ReactElement<RefreshControlProps>;
};

/** A scrolling screen above the tab bar, which already leaves room for the home indicator. */
export function TabScreen({ header, children, footer, gap = 24, refreshControl }: TabScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      {header}
      <ScrollView
        testID="tab-scroll"
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { gap, paddingTop: header ? spacing.s : insets.top + spacing.m },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: spacing.screen, paddingBottom: spacing.l },
  footer: {
    paddingTop: spacing.s,
    paddingBottom: spacing.m,
    paddingHorizontal: spacing.screen,
    gap: spacing.xs,
  },
});
