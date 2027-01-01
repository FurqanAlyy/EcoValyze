import { render, screen } from '@testing-library/react-native';

import { colors } from '@/theme';
import { submissionStatusLabels, type SubmissionStatus } from '@/types/submission';

import { StatusLabel, SubmissionStatusLabel } from '../StatusLabel';

test.each(Object.entries(submissionStatusLabels) as [SubmissionStatus, string][])(
  'shows text for %s',
  async (status, label) => {
    await render(<SubmissionStatusLabel status={status} />);
    expect(screen.getByText(label)).toBeOnTheScreen();
  },
);

test('uses the tone colour', async () => {
  await render(<StatusLabel label="Customer declined" tone="error" icon="alert" />);
  expect(screen.getByText('Customer declined')).toHaveStyle({ color: colors.error });
});
