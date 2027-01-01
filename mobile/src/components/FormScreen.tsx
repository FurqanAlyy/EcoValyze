import { createContext, use, useCallback, useEffect, useRef, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ScrollViewInstance,
  type ViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme';

const RevealFieldContext = createContext<() => void>(() => {});

/** Fields call this when they get the focus, so the form can scroll them into view. */
export function useRevealField(): () => void {
  return use(RevealFieldContext);
}

/** Space for the label above the active field and the message below it. */
const fieldMargin = 40;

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
  const scroll = useRef<ScrollViewInstance>(null);
  const content = useRef<ViewInstance>(null);
  const offset = useRef(0);
  const viewportHeight = useRef(0);
  const mustScrollToEnd = useRef(false);

  useEffect(() => {
    if (endKey !== undefined) mustScrollToEnd.current = true;
  }, [endKey]);

  const revealField = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    if (!input || !content.current) return;
    input.measureLayout(content.current, (_x, y, _width, height) => {
      const top = y - fieldMargin;
      const bottom = y + height + fieldMargin;
      if (top < offset.current) {
        scroll.current?.scrollTo({ y: Math.max(0, top) });
      } else if (bottom > offset.current + viewportHeight.current) {
        scroll.current?.scrollTo({ y: bottom - viewportHeight.current });
      }
    });
  }, []);

  return (
    <KeyboardAvoidingView
      behavior="padding"
      // The footer already leaves room for the home indicator, which the keyboard covers.
      keyboardVerticalOffset={aboveTabBar ? 0 : -insets.bottom}
      style={styles.screen}
    >
      {header}
      <ScrollView
        ref={scroll}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(event) => {
          offset.current = event.nativeEvent.contentOffset.y;
        }}
        // Runs when the new content has its size.
        onContentSizeChange={() => {
          if (mustScrollToEnd.current) scroll.current?.scrollToEnd();
          mustScrollToEnd.current = false;
        }}
        // Runs when the keyboard opens, because it makes this view shorter.
        onLayout={(event) => {
          viewportHeight.current = event.nativeEvent.layout.height;
          revealField();
        }}
      >
        <View
          ref={content}
          collapsable={false}
          style={[styles.content, { paddingTop: topSpacing, gap }]}
        >
          <RevealFieldContext value={revealField}>{children}</RevealFieldContext>
        </View>
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { paddingBottom: aboveTabBar ? spacing.m : Math.max(32, insets.bottom + 12) }]}>
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  content: { flexGrow: 1, paddingHorizontal: spacing.screen, paddingBottom: spacing.l },
  footer: { paddingTop: spacing.s, paddingHorizontal: spacing.screen, gap: spacing.xs },
});
