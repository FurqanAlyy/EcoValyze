import { fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/theme';

import { TextField } from '../TextField';

test('reports typed text', async () => {
  const onChangeText = jest.fn();
  await render(<TextField label="Email" value="" onChangeText={onChangeText} />);
  await fireEvent.changeText(screen.getByLabelText('Email'), 'a@b.co');
  expect(onChangeText).toHaveBeenCalledWith('a@b.co');
});

test('shows the error instead of the hint, with a red border', async () => {
  const props = { label: 'IBAN', value: '', onChangeText: jest.fn(), hint: '24 characters' };
  const { rerender } = await render(<TextField {...props} />);
  expect(screen.getByText('24 characters')).toBeOnTheScreen();

  await rerender(<TextField {...props} error="Start with PK" />);
  expect(screen.getByRole('alert')).toHaveTextContent('Start with PK');
  expect(screen.queryByText('24 characters')).toBeNull();
  expect(screen.getByTestId('text-field-box')).toHaveStyle({ borderColor: colors.error });
});

test('shows a success message', async () => {
  await render(<TextField label="IBAN" value="x" onChangeText={jest.fn()} success="Valid" />);
  expect(screen.getByText('Valid')).toBeOnTheScreen();
  expect(screen.queryByRole('alert')).toBeNull();
});

test('shows and hides a password', async () => {
  await render(<TextField label="Password" value="secret" onChangeText={jest.fn()} password />);
  const input = screen.getByLabelText('Password');
  expect(input).toHaveProp('secureTextEntry', true);
  await fireEvent.press(screen.getByRole('button', { name: 'Show password' }));
  expect(input).toHaveProp('secureTextEntry', false);
  expect(screen.getByRole('button', { name: 'Hide password' })).toBeOnTheScreen();
});
