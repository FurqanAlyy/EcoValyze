import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type RefreshControlProps,
  type ScrollViewInstance,
  type StyleProp,
  type ViewInstance,
  type ViewStyle,
} from 'react-native';

import { getRevealOffset } from '@/utils/keyboard';

type ActiveField = {
  onFocus: (field: ViewInstance | null) => void;
  onBlur: (field: ViewInstance | null) => void;
};

const noScroll: ActiveField = { onFocus: () => {}, onBlur: () => {} };
const ActiveFieldContext = createContext<ActiveField>(noScroll);

/**
 * For every component with an input. `field` is the view around the label, input and message. Call
 * the functions when the input gets and loses the focus.
 */
export function useActiveField(field: RefObject<ViewInstance | null>) {
  const { onFocus, onBlur } = use(ActiveFieldContext);
  return {
    onFocus: useCallback(() => onFocus(field.current), [onFocus, field]),
    onBlur: useCallback(() => onBlur(field.current), [onBlur, field]),
  };
}

/** For fields that do not scroll, such as the search of a sheet that opens above a form. */
export function FixedFields({ children }: { children: ReactNode }) {
  return <ActiveFieldContext value={noScroll}>{children}</ActiveFieldContext>;
}

/** The keyboard and the layout send several changes. This waits for the last one. */
const settleTime = 80;
/** While the view still moves, its position says nothing about where it stops. */
const scrollTime = 350;

type FieldScrollProps = {
  children: ReactNode;
  /** From `useKeyboardSpace`, which the view around this one uses. */
  keyboardOpen: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  /** Scrolls to the end each time this changes, and when the keyboard opens, as in a chat. */
  endKey?: string;
  refreshControl?: ReactElement<RefreshControlProps>;
  testID?: string;
};

/** Scrolls only as far as needed to show the active field with its label and message. */
export function FieldScroll({
  children,
  keyboardOpen,
  style,
  contentStyle,
  endKey,
  refreshControl,
  testID,
}: FieldScrollProps) {
  const scroll = useRef<ScrollViewInstance>(null);
  const content = useRef<ViewInstance>(null);
  const field = useRef<ViewInstance | null>(null);
  const position = useRef({ offset: 0, viewportHeight: 0, contentHeight: 0, movingUntil: 0 });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mustScrollToEnd = useRef(false);

  useEffect(() => {
    if (endKey !== undefined) mustScrollToEnd.current = true;
  }, [endKey]);

  const stop = useCallback(() => clearTimeout(timer.current), []);

  const revealField = useCallback(() => {
    stop();
    const wait = Math.max(settleTime, position.current.movingUntil - Date.now());
    timer.current = setTimeout(() => {
      if (!field.current || !content.current) return;
      // Measured inside the content, so the header and the scroll position do not matter.
      field.current.measureLayout(content.current, (_x, top, _width, height) => {
        const target = getRevealOffset({ ...position.current, top, height });
        if (target === undefined) return;
        position.current.movingUntil = Date.now() + scrollTime;
        scroll.current?.scrollTo({ y: target, animated: true });
      });
    }, wait);
  }, [stop]);

  /** iOS keeps an empty space below the content when the keyboard closes. */
  const removeEmptySpace = useCallback(() => {
    stop();
    timer.current = setTimeout(() => {
      const { offset, viewportHeight, contentHeight } = position.current;
      const end = Math.max(0, contentHeight - viewportHeight);
      if (offset > end + 1) scroll.current?.scrollTo({ y: end, animated: true });
    }, settleTime);
  }, [stop]);

  useEffect(() => stop, [stop]);

  const isChat = endKey !== undefined;
  const handleSpaceChange = useCallback(() => {
    if (!keyboardOpen) removeEmptySpace();
    else if (field.current) revealField();
    else if (isChat) scroll.current?.scrollToEnd();
  }, [keyboardOpen, isChat, removeEmptySpace, revealField]);

  // The system may have made the view shorter before the keyboard event, without a layout after it.
  useEffect(handleSpaceChange, [handleSpaceChange]);

  const activeField = useMemo<ActiveField>(
    () => ({
      onFocus: (active) => {
        field.current = active;
        revealField();
      },
      onBlur: (active) => {
        // The next field may already have the focus.
        if (field.current === active) field.current = null;
      },
    }),
    [revealField],
  );

  return (
    <ScrollView
      ref={scroll}
      testID={testID}
      style={style}
      contentContainerStyle={styles.fill}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
      scrollEventThrottle={16}
      onScroll={(event) => {
        position.current.offset = event.nativeEvent.contentOffset.y;
      }}
      onMomentumScrollEnd={(event) => {
        position.current.offset = event.nativeEvent.contentOffset.y;
      }}
      // The user decides where to look.
      onScrollBeginDrag={stop}
      // A new message, an error below a field, or another line in a long note.
      onContentSizeChange={(_width, height) => {
        position.current.contentHeight = height;
        if (mustScrollToEnd.current) scroll.current?.scrollToEnd();
        else if (keyboardOpen && field.current) revealField();
        mustScrollToEnd.current = false;
      }}
      // The keyboard opens, closes or changes its height.
      onLayout={(event) => {
        position.current.viewportHeight = event.nativeEvent.layout.height;
        handleSpaceChange();
      }}
    >
      <View ref={content} collapsable={false} style={[styles.fill, contentStyle]}>
        <ActiveFieldContext value={activeField}>{children}</ActiveFieldContext>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({ fill: { flexGrow: 1 } });
