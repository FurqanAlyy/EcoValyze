import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

type OverlayOptions = {
  /** The focus stays inside. Without it, Tab can leave. */
  modal: boolean;
  onClose: () => void;
  /** While something is being sent, Escape does nothing. */
  locked?: boolean;
  /** The focus moves in again when this changes, such as for another record. */
  contentKey?: string;
  /** Used when the element that opened it is not known, such as after opening a link. */
  getFallback?: () => HTMLElement | null;
};

type Overlay = { element: HTMLElement; options: OverlayOptions };

/** The open panels and dialogs. Only the last one reacts to the keyboard. */
const overlays: Overlay[] = [];

/**
 * The keyboard behaviour of side panels and dialogs: the focus moves in when it opens, Escape closes
 * it, and the focus returns to where it was.
 */
export function useOverlay(ref: RefObject<HTMLElement | null>, options: OverlayOptions): void {
  const { modal, contentKey } = options;
  const entry = useRef<Overlay>(undefined);
  const opener = useRef<HTMLElement>(undefined);

  useLayoutEffect(() => {
    if (entry.current) entry.current.options = options;
  });

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const current: Overlay = { element, options };
    entry.current = current;
    overlays.push(current);
    return () => {
      overlays.splice(overlays.indexOf(current), 1);
      const active = document.activeElement;
      // On a wide screen the user can be working in the table. Leave the focus there.
      if (active && active !== document.body && !element.contains(active)) return;
      const target = opener.current?.isConnected
        ? opener.current
        : (overlays.at(-1)?.element ?? current.options.getFallback?.());
      target?.focus();
    };
    // Registered once. The options are kept up to date above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);

  useLayoutEffect(() => {
    const element = ref.current;
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body && !element?.contains(active)) {
      opener.current = active;
    }
    element?.focus({ preventScroll: true });
  }, [ref, contentKey]);

  // The window became narrower, so the panel now covers what had the focus.
  useLayoutEffect(() => {
    if (modal && !ref.current?.contains(document.activeElement) && isTop(entry.current)) {
      ref.current?.focus({ preventScroll: true });
    }
  }, [ref, modal]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const current = entry.current;
      if (!current || !isTop(current) || event.defaultPrevented) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!current.options.locked) current.options.onClose();
      } else if (event.key === 'Tab' && current.options.modal) {
        keepInside(current.element, event);
      }
    }
    function onFocusIn(event: FocusEvent) {
      const current = entry.current;
      if (!current?.options.modal || !isTop(current)) return;
      if (event.target instanceof Node && !current.element.contains(event.target)) {
        current.element.focus({ preventScroll: true });
      }
    }
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, []);
}

function isTop(overlay: Overlay | undefined): boolean {
  return overlay !== undefined && overlays.at(-1) === overlay;
}

const focusable =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';

/** After the last control comes the first one, and the other way round. */
function keepInside(element: HTMLElement, event: KeyboardEvent): void {
  const controls = [...element.querySelectorAll<HTMLElement>(focusable)].filter(
    (control) => control.tabIndex >= 0 && !isSkippedRadio(control),
  );
  const first = controls[0];
  const last = controls.at(-1);
  const active = document.activeElement;
  if (!first || !last) {
    event.preventDefault();
    return element.focus();
  }
  if (event.shiftKey && (active === first || active === element)) {
    event.preventDefault();
    last.focus();
  } else if (!element.contains(active) || (!event.shiftKey && active === last)) {
    event.preventDefault();
    first.focus();
  }
}

/** Tab reaches only the chosen radio of a group. */
function isSkippedRadio(control: HTMLElement): boolean {
  if (!(control instanceof HTMLInputElement) || control.type !== 'radio' || control.checked) {
    return false;
  }
  return [...document.getElementsByName(control.name)].some(
    (other) => other instanceof HTMLInputElement && other.checked,
  );
}
