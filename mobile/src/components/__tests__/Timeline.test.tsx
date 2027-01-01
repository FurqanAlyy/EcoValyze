import { render, screen } from '@testing-library/react-native';

import { Timeline } from '../Timeline';

test('describes each step and its state in words', async () => {
  await render(
    <Timeline
      items={[
        { title: 'Submitted', caption: '30 Dec', state: 'done' },
        { title: 'Pickup scheduled', state: 'current' },
        { title: 'Paid', state: 'upcoming' },
      ]}
    />,
  );
  expect(screen.getByLabelText('Submitted, done, 30 Dec')).toBeOnTheScreen();
  expect(screen.getByLabelText('Pickup scheduled, current step')).toBeOnTheScreen();
  expect(screen.getByLabelText('Paid, not started')).toBeOnTheScreen();
});
