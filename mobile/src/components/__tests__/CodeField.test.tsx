import { fireEvent, render, screen } from '@testing-library/react-native';

import { CodeField, getNextCode } from '../CodeField';

test.each([
  ['typing', '48', '482', '482'],
  ['backspace', '482', '48', '48'],
  ['a pasted code', '', '482913', '482913'],
  ['a pasted code with a space', '', '482 913', '482913'],
  ['a code pasted after a full one', '111111', '111111482913', '482913'],
  ['letters', '4', '4a', '4'],
  ['a seventh digit', '482913', '4829137', '482913'],
])('handles %s', (_name, previous, text, expected) => {
  expect(getNextCode(previous, text)).toBe(expected);
});

test('shows one digit per box and the error', async () => {
  const onChangeText = jest.fn();
  await render(
    <CodeField label="Code" value="48" onChangeText={onChangeText} error="Enter all 6 digits." />,
  );
  expect(screen.getByText('4', { includeHiddenElements: true })).toBeOnTheScreen();
  expect(screen.getByText('8', { includeHiddenElements: true })).toBeOnTheScreen();
  expect(screen.getByRole('alert')).toHaveTextContent('Enter all 6 digits.');
  await fireEvent.changeText(screen.getByLabelText('Code'), '482');
  expect(onChangeText).toHaveBeenCalledWith('482');
});
