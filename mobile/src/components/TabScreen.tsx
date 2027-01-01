import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View, type RefreshControlProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardSpace } from '@/hooks/useKeyboardSpace';
import { colors, spacing } from '@/theme';

import { FieldScroll } from './FieldScroll';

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
  const { ref, onLayout, space, isOpen } = useKeyboardSpace();
  return (
    <View ref={ref} onLayout={onLayout} style={[styles.screen, { paddingBottom: space }]}>
      {header}
      <FieldScroll
        testID="tab-scroll"
        keyboardOpen={isOpen}
        style={styles.scroll}
        contentStyle={[
          styles.content,
          { gap, paddingTop: header ? spacing.s : insets.top + spacing.m },
        ]}
        refreshControl={refreshControl}
      >
        {children}
      </FieldScroll>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.screen, paddingBottom: spacing.l },
  footer: {
    paddingTop: spacing.s,
    paddingBottom: spacing.m,
    paddingHorizontal: spacing.screen,
    gap: spacing.xs,
  },
});
