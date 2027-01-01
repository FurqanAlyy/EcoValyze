import { fireEvent, render, screen } from '@testing-library/react-native';

import ComponentScreen from '../../app/dev/components';

test('shows a section for every component', async () => {
  await render(<ComponentScreen />);
  for (const name of [
    'Button',
    'Text input',
    'Option selector',
    'List row',
    'Status label',
    'Timeline',
    'Progress steps',
    'Screen header',
    'Bottom sheet',
  ]) {
    expect(screen.getByRole('header', { name })).toBeOnTheScreen();
  }
});

test('the email error appears on submit, then clears once corrected', async () => {
  const message = 'Enter an email like name@example.com.';
  await render(<ComponentScreen />);
  const input = screen.getByLabelText('Email');
  await fireEvent.changeText(input, 'ayesha');
  expect(screen.queryByText(message)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Submit email' }));
  expect(screen.getByText(message)).toBeOnTheScreen();
  await fireEvent.changeText(input, 'ayesha@example.com');
  expect(screen.queryByText(message)).toBeNull();
});
