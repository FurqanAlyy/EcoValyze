import { fireEvent, render, screen } from '@testing-library/react-native';

import { ScreenHeader } from '../ScreenHeader';

test('goes back and closes', async () => {
  const onBack = jest.fn();
  const onClose = jest.fn();
  await render(<ScreenHeader onBack={onBack} onClose={onClose} stepText="Step 1 of 5" />);
  expect(screen.getByText('Step 1 of 5')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  expect(onBack).toHaveBeenCalledTimes(1);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('has no close button unless asked', async () => {
  await render(<ScreenHeader onBack={jest.fn()} size="agent" title="Pickup 3 of 6" />);
  expect(screen.getByText('Pickup 3 of 6')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
});
