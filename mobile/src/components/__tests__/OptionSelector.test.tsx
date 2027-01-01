import { fireEvent, render, screen } from '@testing-library/react-native';

import { getColumnCount, OptionSelector } from '../OptionSelector';

const options = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'unsure', label: 'Not sure' },
] as const;

test('selects nothing by default and reports a choice', async () => {
  const onChange = jest.fn();
  await render(
    <OptionSelector label="Power" options={options} value={null} onChange={onChange} columns={2} />,
  );
  for (const option of screen.getAllByRole('radio')) expect(option).not.toBeChecked();
  await fireEvent.press(screen.getByRole('radio', { name: 'No' }));
  expect(onChange).toHaveBeenCalledWith('no');
});

test('marks only the selected option', async () => {
  await render(
    <OptionSelector label="Power" options={options} value="yes" onChange={jest.fn()} columns={3} />,
  );
  expect(screen.getByRole('radio', { name: 'Yes' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'No' })).not.toBeChecked();
});

test.each([
  [3, 1, 3],
  [3, 1.4, 2],
  [5, 1.4, 3],
  [2, 2, 1],
  [2, 3, 1],
])('%d columns at text scale %d become %d', (columns, fontScale, expected) => {
  expect(getColumnCount(columns, fontScale)).toBe(expected);
});
