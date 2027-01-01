import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { Button } from '../Button';

const announce = jest
  .spyOn(AccessibilityInfo, 'announceForAccessibility')
  .mockImplementation(() => {});

beforeEach(() => announce.mockClear());

test('calls onPress', async () => {
  const onPress = jest.fn();
  await render(<Button label="Continue" onPress={onPress} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(announce).not.toHaveBeenCalled();
});

test('does not call onPress when disabled', async () => {
  const onPress = jest.fn();
  await render(<Button label="Continue" onPress={onPress} disabled />);
  const button = screen.getByRole('button', { name: 'Continue' });
  expect(button).toBeDisabled();
  await fireEvent.press(button);
  expect(onPress).not.toHaveBeenCalled();
});

test('while loading, blocks presses, is busy, keeps its name and is announced', async () => {
  const onPress = jest.fn();
  const { rerender } = await render(<Button label="Continue" onPress={onPress} />);
  await rerender(<Button label="Continue" onPress={onPress} loading />);
  const button = screen.getByRole('button', { name: 'Continue' });
  expect(button).toBeBusy();
  expect(button).toBeDisabled();
  await fireEvent.press(button);
  expect(onPress).not.toHaveBeenCalled();
  expect(announce).toHaveBeenCalledWith('Continue, loading');
});

test('keeps the same height and hidden label while loading', async () => {
  const { rerender } = await render(<Button label="Continue" onPress={jest.fn()} />);
  expect(screen.getByRole('button')).toHaveStyle({ minHeight: 52 });
  await rerender(<Button label="Continue" onPress={jest.fn()} loading />);
  expect(screen.getByRole('button')).toHaveStyle({ minHeight: 52 });
  expect(screen.getByText('Continue', { includeHiddenElements: true })).toBeOnTheScreen();
  expect(screen.getByText('Continue', { includeHiddenElements: true })).not.toBeVisible();
});

test('agent buttons are taller', async () => {
  await render(<Button label="Navigate" onPress={jest.fn()} size="agent" />);
  expect(screen.getByRole('button')).toHaveStyle({ minHeight: 60 });
});
