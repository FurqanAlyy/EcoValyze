import { getCoveredHeight, getRevealOffset } from '../keyboard';

const view = { offset: 0, viewportHeight: 320, contentHeight: 900 };

test('room is made once: none when the system already made the view shorter', () => {
  expect(getCoveredHeight(800, null)).toBe(0);
  expect(getCoveredHeight(800, 500)).toBe(300);
  expect(getCoveredHeight(500, 500)).toBe(0);
  // Above a tab bar, only the part that is really covered.
  expect(getCoveredHeight(724, 500)).toBe(224);
});

test('a visible field does not move', () => {
  expect(getRevealOffset({ ...view, top: 200, height: 76 })).toBeUndefined();
  expect(getRevealOffset({ ...view, top: 0, height: 76 })).toBeUndefined();
  expect(getRevealOffset({ ...view, offset: 200, top: 200, height: 76 })).toBeUndefined();
});

test('a hidden field moves only as far as needed', () => {
  // Below: its end stops 12 above the keyboard.
  expect(getRevealOffset({ ...view, top: 400, height: 76 })).toBe(168);
  // Above: its label stops 12 below the top.
  expect(getRevealOffset({ ...view, offset: 300, top: 200, height: 76 })).toBe(188);
});

test('never scrolls past the start or the end', () => {
  expect(getRevealOffset({ ...view, offset: 50, top: 4, height: 76 })).toBe(0);
  expect(getRevealOffset({ ...view, contentHeight: 480, top: 400, height: 76 })).toBe(160);
  expect(getRevealOffset({ ...view, contentHeight: 200, top: 100, height: 76 })).toBeUndefined();
});

test('a field taller than the space shows its last line', () => {
  expect(getRevealOffset({ ...view, top: 100, height: 400 })).toBe(192);
});
