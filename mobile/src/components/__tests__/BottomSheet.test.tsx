import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppText } from '../AppText';
import { BottomSheet } from '../BottomSheet';
import { Button } from '../Button';

test('renders nothing when closed', async () => {
  await render(<BottomSheet visible={false} title="Choose a model" onClose={jest.fn()} />);
  expect(screen.queryByText('Choose a model')).toBeNull();
});

test('shows its content and actions, and closes', async () => {
  const onClose = jest.fn();
  await render(
    <BottomSheet
      visible
      title="Choose a model"
      onClose={onClose}
      closeLabel="Close model list"
      actions={<Button label="Save" onPress={jest.fn()} />}
    >
      <AppText>Content</AppText>
    </BottomSheet>,
  );
  expect(screen.getByRole('header', { name: 'Choose a model' })).toBeOnTheScreen();
  expect(screen.getByText('Content')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Close model list' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});
