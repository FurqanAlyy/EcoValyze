import type { ReactNode } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardSpace } from '@/hooks/useKeyboardSpace';
import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { FieldScroll, FixedFields } from './FieldScroll';
import { IconButton } from './IconButton';

type BottomSheetProps = {
  visible: boolean;
  title: string;
  /** Called by the close button and the Android back button. */
  onClose: () => void;
  /** Adds a close button with this accessible name, such as "Close model list". */
  closeLabel?: string;
  /** Stays above the scrolling content, such as a search field. */
  top?: ReactNode;
  /** Buttons that stay below the scrolling content. */
  actions?: ReactNode;
  /** Fixed height for long lists. Shrinks to fit smaller screens. */
  height?: number;
  children?: ReactNode;
};

export function BottomSheet({
  visible,
  title,
  onClose,
  closeLabel,
  top,
  actions,
  height,
  children,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { ref, onLayout, space, isOpen } = useKeyboardSpace();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View
        ref={ref}
        onLayout={onLayout}
        style={[styles.overlay, { paddingTop: insets.top + spacing.xl, paddingBottom: space }]}
      >
        <View
          accessibilityViewIsModal
          // The design's 28px includes 20px for the home indicator, which the keyboard covers.
          style={[
            styles.sheet,
            { height, paddingBottom: isOpen ? spacing.m : Math.max(28, insets.bottom + 8) },
          ]}
        >
          <View style={styles.titleRow}>
            <AppText
              variant="title"
              weight="semibold"
              accessibilityRole="header"
              style={styles.title}
            >
              {title}
            </AppText>
            {closeLabel ? (
              <View style={styles.close}>
                <IconButton icon="close" accessibilityLabel={closeLabel} onPress={onClose} />
              </View>
            ) : null}
          </View>
          {top ? (
            <FixedFields>
              <View style={styles.top}>{top}</View>
            </FixedFields>
          ) : null}
          {children ? (
            <FieldScroll
              keyboardOpen={isOpen}
              style={height === undefined ? styles.content : styles.contentFill}
              contentStyle={styles.contentInner}
            >
              {children}
            </FieldScroll>
          ) : null}
          {actions ? (
            <View style={[styles.actions, height === undefined && styles.actionsGap]}>
              {actions}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet: {
    flexShrink: 1,
    gap: spacing.l,
    paddingTop: spacing.xl,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screen,
  },
  title: { flex: 1 },
  close: { marginVertical: -6, marginRight: -10 },
  content: { flexGrow: 0, flexShrink: 1 },
  contentFill: { flex: 1 },
  // Padding sits inside the scroll view so focus outlines are not cut off.
  contentInner: { gap: spacing.l, paddingHorizontal: spacing.screen },
  top: { paddingHorizontal: spacing.screen },
  actions: { gap: spacing.xs, paddingHorizontal: spacing.screen },
  actionsGap: { marginTop: spacing.s },
});
