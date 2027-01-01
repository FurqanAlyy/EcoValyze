import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardSpace } from '@/hooks/useKeyboardSpace';
import { colors, spacing } from '@/theme';

import { FieldScroll } from './FieldScroll';

type FormScreenProps = {
  /** Stays at the top, such as the screen header and progress. */
  header: ReactNode;
  children: ReactNode;
  /** Stays above the keyboard. */
  footer?: ReactNode;
  /** Space above the content: 8 on most screens, 20 below a progress bar. */
  topSpacing?: 8 | 20;
  gap?: 16 | 20 | 24 | 28;
  /** The tab bar already leaves room for the home indicator. */
  aboveTabBar?: boolean;
  /** Scrolls to the end each time this changes, such as for a new message. */
  endKey?: string;
};

/** Keeps both the active field and the footer buttons above the keyboard. */
export function FormScreen({
  header,
  children,
  footer,
  topSpacing = 8,
  gap = 24,
  aboveTabBar = false,
  endKey,
}: FormScreenProps) {
  const insets = useSafeAreaInsets();
  const { ref, onLayout, space, isOpen } = useKeyboardSpace();
  // The keyboard covers the home indicator, so the footer needs no room for it.
  const footerSpace = aboveTabBar || isOpen ? spacing.m : Math.max(32, insets.bottom + 12);

  return (
    <View ref={ref} onLayout={onLayout} style={[styles.screen, { paddingBottom: space }]}>
      {header}
      <FieldScroll
        keyboardOpen={isOpen}
        endKey={endKey}
        style={styles.scroll}
        contentStyle={[styles.content, { paddingTop: topSpacing, gap }]}
      >
        {children}
      </FieldScroll>
      {footer ? (
        <View style={[styles.footer, { paddingBottom: footerSpace }]}>{footer}</View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.screen, paddingBottom: spacing.l },
  footer: { paddingTop: spacing.s, paddingHorizontal: spacing.screen, gap: spacing.xs },
});
