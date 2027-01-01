/** Space between the active field and the keyboard. */
const fieldMargin = 12;

/** How much of a view the keyboard covers. It is 0 when the system already made the view shorter. */
export function getCoveredHeight(viewBottom: number, keyboardTop: number | null): number {
  return keyboardTop === null ? 0 : Math.max(0, Math.round(viewBottom - keyboardTop));
}

type RevealInput = {
  /** The field with its label and message, measured from the start of the content. */
  top: number;
  height: number;
  /** How far the content is scrolled now. */
  offset: number;
  viewportHeight: number;
  contentHeight: number;
};

/** Where to scroll so that the field is visible. Undefined when it already is. */
export function getRevealOffset({
  top,
  height,
  offset,
  viewportHeight,
  contentHeight,
}: RevealInput): number | undefined {
  const lowest = top + height + fieldMargin - viewportHeight;
  const highest = top - fieldMargin;
  let target = offset;
  // A field taller than the space, such as a long note, keeps its last line visible.
  if (lowest > highest || offset < lowest) target = lowest;
  else if (top < offset) target = highest;
  const end = Math.max(0, contentHeight - viewportHeight);
  target = Math.min(Math.max(0, target), end);
  return Math.abs(target - offset) < 1 ? undefined : target;
}
