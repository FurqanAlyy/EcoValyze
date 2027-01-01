// Replays what a phone sends when the keyboard opens. The positions are made up, so this checks the
// decisions only. How it looks must be checked on a phone.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { createRef } from 'react';
import {
  DeviceEventEmitter,
  ScrollView,
  View,
  type ScrollViewInstance,
  type ViewInstance,
} from 'react-native';

import { BottomSheet } from '../BottomSheet';
import { FormScreen } from '../FormScreen';
import { TextField } from '../TextField';

const screenHeight = 800;
const keyboardTop = 500;
/** What is not the scrolling area: the header and footer. */
const fixedHeight = 180;

let scrollTo: jest.Mock;
let scrollToEnd: jest.Mock;
/** Where the form ends in the window. Less than the screen when the system resizes it. */
let windowBottom: number;
/** The active field in the content. */
let field: { top: number; height: number };

const noop = () => {};
const wait = (time = 1000) => act(() => jest.advanceTimersByTimeAsync(time));
const getScroll = () =>
  screen.container.queryAll((element) => element.type === 'RCTScrollView').slice(-1)[0];
const setHeight = (height: number) =>
  fireEvent(getScroll(), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height } } });
const focus = (label: string) => fireEvent(screen.getByLabelText(label), 'focus');
const moveKeyboard = (isOpen: boolean) =>
  act(async () => {
    DeviceEventEmitter.emit(isOpen ? 'keyboardWillShow' : 'keyboardWillHide', {
      duration: 0,
      easing: 'keyboard',
      endCoordinates: {
        screenX: 0,
        screenY: isOpen ? keyboardTop : screenHeight,
        width: 360,
        height: isOpen ? screenHeight - keyboardTop : 0,
      },
    });
  });

beforeEach(async () => {
  jest.useFakeTimers();
  windowBottom = screenHeight;
  field = { top: 200, height: 76 };
  const scroll = createRef<ScrollViewInstance>();
  const view = createRef<ViewInstance>();
  await render(
    <>
      <ScrollView ref={scroll} />
      <View ref={view} />
    </>,
  );
  // Every test component shares these functions.
  scrollTo = scroll.current?.scrollTo as unknown as jest.Mock;
  scrollToEnd = scroll.current?.scrollToEnd as unknown as jest.Mock;
  const measureInWindow = view.current?.measureInWindow as unknown as jest.Mock;
  const measureLayout = view.current?.measureLayout as unknown as jest.Mock;
  measureInWindow.mockImplementation((done) => done(0, 0, 360, windowBottom));
  measureLayout.mockImplementation((_parent, done) => done(0, field.top, 320, field.height));
  await screen.unmount();
  scrollTo.mockClear();
  scrollToEnd.mockClear();
});
afterEach(() => jest.useRealTimers());

async function openForm(endKey?: string) {
  await render(
    <FormScreen header={<View />} footer={<View />} endKey={endKey}>
      <TextField label="Email" value="" onChangeText={noop} />
      <TextField label="Phone" value="" onChangeText={noop} />
    </FormScreen>,
  );
  await act(() => getScroll().props.onContentSizeChange?.(360, 900));
  await setHeight(screenHeight - fixedHeight);
  await wait();
}
const getPadding = () => screen.toJSON();

test('a visible field does not move when only the form makes room', async () => {
  await openForm();
  await focus('Email');
  await moveKeyboard(true);
  expect(JSON.stringify(getPadding())).toContain('"paddingBottom":300');
  await setHeight(keyboardTop - fixedHeight);
  await wait();
  expect(scrollTo).not.toHaveBeenCalled();
});

test('it also does not move when the system makes room too', async () => {
  await openForm();
  await focus('Email');
  // For a moment both make room, which used to scroll the field out of view.
  await moveKeyboard(true);
  await setHeight(20);
  windowBottom = keyboardTop;
  const form = screen.container.queryAll((element) => element.type === 'View')[0];
  await fireEvent(form, 'layout', { nativeEvent: { layout: { height: keyboardTop } } });
  await setHeight(keyboardTop - fixedHeight);
  await wait();
  expect(JSON.stringify(getPadding())).not.toContain('"paddingBottom":300');
  expect(scrollTo).not.toHaveBeenCalled();
});

test('a covered field scrolls once, even when the window was resized before the event', async () => {
  await openForm();
  field.top = 400;
  windowBottom = keyboardTop;
  await focus('Email');
  await setHeight(keyboardTop - fixedHeight);
  await moveKeyboard(true);
  await wait();
  expect(scrollTo.mock.calls).toEqual([[{ y: 168, animated: true }]]);
});

test('Next waits for the scroll that still runs', async () => {
  await openForm();
  field.top = 400;
  await focus('Email');
  await moveKeyboard(true);
  await setHeight(keyboardTop - fixedHeight);
  await wait(100);
  expect(scrollTo).toHaveBeenCalledTimes(1);
  await focus('Phone');
  field.top = 500;
  await wait(100);
  expect(scrollTo).toHaveBeenCalledTimes(1);
  await fireEvent.scroll(getScroll(), { nativeEvent: { contentOffset: { y: 168 } } });
  await wait();
  expect(scrollTo).toHaveBeenLastCalledWith({ y: 268, animated: true });
});

test('an error below the active field is scrolled into view', async () => {
  await openForm();
  field = { top: 230, height: 76 };
  await focus('Email');
  await moveKeyboard(true);
  await setHeight(keyboardTop - fixedHeight);
  await wait();
  expect(scrollTo).not.toHaveBeenCalled();
  field.height = 100;
  await act(() => getScroll().props.onContentSizeChange?.(360, 924));
  await wait();
  expect(scrollTo).toHaveBeenLastCalledWith({ y: 22, animated: true });
});

test('closing the keyboard gives the room back and leaves no empty space', async () => {
  await openForm();
  field.top = 800;
  await focus('Email');
  await moveKeyboard(true);
  await setHeight(keyboardTop - fixedHeight);
  await wait();
  expect(scrollTo).toHaveBeenLastCalledWith({ y: 568, animated: true });
  await fireEvent.scroll(getScroll(), { nativeEvent: { contentOffset: { y: 568 } } });
  await moveKeyboard(false);
  await setHeight(screenHeight - fixedHeight);
  await wait();
  expect(JSON.stringify(getPadding())).not.toContain('"paddingBottom":300');
  expect(scrollTo).toHaveBeenLastCalledWith({ y: 280, animated: true });
});

test('a chat shows its last message when the keyboard opens', async () => {
  await openForm('1 answered');
  scrollToEnd.mockClear();
  await moveKeyboard(true);
  await setHeight(keyboardTop - fixedHeight);
  expect(scrollToEnd).toHaveBeenCalled();
});

test('the search of a sheet never scrolls the form behind it', async () => {
  field.top = 700;
  await render(
    <FormScreen header={<View />}>
      <BottomSheet
        visible
        title="Choose a model"
        onClose={noop}
        top={<TextField label="Search models" value="" onChangeText={noop} />}
      >
        <View />
      </BottomSheet>
    </FormScreen>,
  );
  await focus('Search models');
  await moveKeyboard(true);
  await wait();
  expect(scrollTo).not.toHaveBeenCalled();
});
