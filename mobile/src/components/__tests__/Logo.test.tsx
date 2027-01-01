import { render, screen } from '@testing-library/react-native';

import { Logo } from '../Logo';

test('renders at the requested size and is hidden from screen readers', async () => {
  await render(<Logo size={48} />);
  expect(screen.queryByTestId('logo')).toBeNull();
  const logo = screen.getByTestId('logo', { includeHiddenElements: true });
  expect(logo).toHaveStyle({ width: 48, height: 48 });
});
