import { render, screen } from '@testing-library/react-native';

import { colors } from '@/theme';

import { ProgressSteps } from '../ProgressSteps';

test('fills the completed steps only', async () => {
  await render(<ProgressSteps total={5} completed={2} />);
  const bars = screen.getByTestId('progress-steps', { includeHiddenElements: true }).children;
  expect(bars).toHaveLength(5);
  bars.forEach((bar, index) => {
    if (typeof bar === 'string') throw new Error('Expected a view');
    expect(bar).toHaveStyle({ backgroundColor: index < 2 ? colors.accent : colors.border });
  });
});
