import { fireEvent, render, screen } from '@testing-library/react-native';

import { DeviceRow, NavigationRow, NumberedRow, RowGroup, SelectRow, ValueRow } from '../ListRow';
import { StatusLabel, SubmissionStatusLabel } from '../StatusLabel';

test('value rows show their label and value', async () => {
  await render(
    <RowGroup>
      <ValueRow label="Name" value="Ayesha Khan" />
      <ValueRow label="Agent ID" value="EV-A118" size="agent" />
    </RowGroup>,
  );
  expect(screen.getByText('Name')).toBeOnTheScreen();
  expect(screen.getByText('EV-A118')).toBeOnTheScreen();
});

test('navigation rows can be pressed', async () => {
  const onPress = jest.fn();
  await render(<NavigationRow title="Help" caption="Call support" onPress={onPress} />);
  await fireEvent.press(screen.getByRole('button', { name: /Help/ }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('device rows format the amount and show the status', async () => {
  const onPress = jest.fn();
  await render(
    <DeviceRow
      image={{ uri: 'test' }}
      name="HP Pavilion 15"
      caption="12 Dec 2026"
      amount={9400}
      status={<SubmissionStatusLabel status="paid" />}
      onPress={onPress}
    />,
  );
  expect(screen.getByText('PKR 9,400')).toBeOnTheScreen();
  expect(screen.getByText('Paid')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button'));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('numbered rows show the stop', async () => {
  await render(
    <NumberedRow
      number={5}
      title="Township"
      caption="Lenovo Tab M10"
      detail="2–4 pm"
      status={<StatusLabel label="Location missing" tone="warning" size="agent" />}
      onPress={jest.fn()}
    />,
  );
  expect(screen.getByText('5')).toBeOnTheScreen();
  expect(screen.getByText('Location missing')).toBeOnTheScreen();
});

test('select rows expose the selected state', async () => {
  const onPress = jest.fn();
  await render(
    <>
      <SelectRow label="Price is too low" selected onPress={onPress} />
      <SelectRow label="Another reason" selected={false} onPress={onPress} />
    </>,
  );
  expect(screen.getByRole('radio', { name: 'Price is too low' })).toBeChecked();
  const other = screen.getByRole('radio', { name: 'Another reason' });
  expect(other).not.toBeChecked();
  await fireEvent.press(other);
  expect(onPress).toHaveBeenCalledTimes(1);
});
