import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, type KeyboardEvent, type ViewInstance } from 'react-native';

import { getCoveredHeight } from '@/utils/keyboard';

/**
 * The only place that makes room for the keyboard. It measures where the view really ends, so the
 * room is not added again when the system has already made the window shorter, and a tab bar or the
 * home indicator below the view is not counted.
 *
 * Give `ref` and `onLayout` to a view that fills its parent, with `space` as its bottom padding.
 */
export function useKeyboardSpace() {
  const ref = useRef<ViewInstance>(null);
  const keyboardTop = useRef<number | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [space, setSpace] = useState(0);

  const measure = useCallback(() => {
    if (keyboardTop.current === null) return setSpace(0);
    ref.current?.measureInWindow((_x, y, _width, height) => {
      setSpace(getCoveredHeight(y + height, keyboardTop.current));
    });
  }, []);

  useEffect(() => {
    function open(event: KeyboardEvent) {
      const { height, screenY } = event.endCoordinates;
      // Moves together with the keyboard on iOS. Android gives no duration.
      Keyboard.scheduleLayoutAnimation(event);
      // iOS reports an empty keyboard when it fades out.
      keyboardTop.current = height > 0 ? screenY : null;
      setIsOpen(height > 0);
      measure();
    }
    function close(event: KeyboardEvent) {
      Keyboard.scheduleLayoutAnimation(event);
      keyboardTop.current = null;
      setIsOpen(false);
      measure();
    }
    const isIos = Platform.OS === 'ios';
    const subscriptions = [
      Keyboard.addListener(isIos ? 'keyboardWillShow' : 'keyboardDidShow', open),
      Keyboard.addListener(isIos ? 'keyboardWillHide' : 'keyboardDidHide', close),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, [measure]);

  return { ref, onLayout: measure, space, isOpen };
}
