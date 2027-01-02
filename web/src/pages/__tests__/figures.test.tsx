import { act, screen, waitFor, within } from '@testing-library/react';

import { publishRates } from '@/api/rates';

import { asAdmin } from '../../../test/admin';
import { changeInOtherTab, openAs, people } from '../../../test/app';
import { readSaved } from '../../../test/storage';

jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

describe('heatmap', () => {
  const shapes = () => within(screen.getByRole('radiogroup')).getAllByRole('radio');

  test('the map and the table have the same numbers, and no hidden area is in the table', async () => {
    await openAs(people.admin, '/admin/heatmap');
    const table = await screen.findByRole('table', { name: 'Areas by devices' });
    const rows = within(table).getAllByRole('row').slice(1);
    const shown = rows.map((row) => {
      const area = within(row).getByRole('button').textContent;
      const number = within(row).getAllByRole('cell').find((cell) => cell.querySelector('strong'));
      return `${area}, ${number?.textContent} devices`;
    });
    const labels = shapes().map((shape) => shape.getAttribute('aria-label') ?? '');
    expect(labels).toHaveLength(18);
    expect(labels.filter((label) => !label.includes('fewer than')).sort()).toEqual(shown.sort());
    expect(screen.getByText(/Simplified map/)).toBeVisible();
  });

  test('works with the keyboard and with one Tab stop', async () => {
    const { user } = await openAs(people.admin, '/admin/heatmap');
    await screen.findByRole('radiogroup');
    expect(shapes().filter((shape) => shape.getAttribute('tabindex') === '0')).toHaveLength(1);
    const first = shapes().find((shape) => shape.getAttribute('aria-checked') === 'true')!;
    act(() => first.focus());
    await user.keyboard('{End}');
    const last = shapes().find((shape) => shape.getAttribute('aria-checked') === 'true')!;
    expect(last).not.toBe(first);
    expect(last).toHaveFocus();
    expect(screen.getByText(last.getAttribute('aria-label') ?? '')).toBeVisible();
    await user.keyboard('{ArrowRight}');
    expect(first).toHaveFocus();
  });

  test('the filters are in the address', async () => {
    const { user, getAddress } = await openAs(people.admin, '/admin/heatmap?days=5');
    expect(await screen.findByLabelText('Date')).toHaveValue('30');
    await user.selectOptions(screen.getByLabelText('Date'), '90');
    await user.selectOptions(screen.getByLabelText('Category'), 'laptop');
    expect(getAddress()).toBe('/admin/heatmap?days=90&category=laptop');
  });
});

describe('rates', () => {
  const openRates = async () => {
    const app = await openAs(people.admin, '/admin/rates');
    await app.user.click(await screen.findByRole('button', { name: 'Edit rates' }));
    return app;
  };
  const publish = () => screen.getByRole('button', { name: 'Publish rates' });
  const fill = async (user: Awaited<ReturnType<typeof openRates>>['user'], name: string, text: string) => {
    const field = screen.getByRole('textbox', { name });
    await user.clear(field);
    if (text) await user.type(field, text);
  };

  test('publishing lists every change first', async () => {
    const { user } = await openRates();
    expect(publish()).toHaveAttribute('aria-disabled', 'true');
    await fill(user, 'Gold', '50000');
    expect(screen.getByText('Was 38,000')).toBeVisible();
    expect(screen.getByText(/Gold changes by 32%/)).toBeVisible();
    await user.click(screen.getByRole('tab', { name: /Condition deductions/ }));
    await fill(user, 'Cracked screen, laptops', '950');
    await user.click(publish());
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText('38,000 to 50,000')).toBeVisible();
    expect(dialog.getByText('900 to 950')).toBeVisible();
    await user.click(dialog.getByRole('button', { name: 'Publish rates' }));
    // The page starts again with the new rates, so the message is looked up each time.
    await waitFor(() => expect(screen.getByText(/New rates are live/)).toBeVisible());
    expect(readSaved().rates.values).toMatchObject({ gold: 50000, 'crackedScreen.laptop': 950 });
  });

  test('a wrong amount is shown on the first publish, and its tab opens', async () => {
    const { user } = await openRates();
    await fill(user, 'Gold', '');
    expect(screen.queryByText(/Enter a whole amount/)).toBeNull();
    await user.click(screen.getByRole('tab', { name: /Rules/ }));
    await user.click(publish());
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Gold' })).toHaveFocus());
    expect(screen.getByText('Enter a whole amount for Gold.')).toBeVisible();
    await fill(user, 'Gold', '39000');
    expect(screen.queryByText(/Enter a whole amount/)).toBeNull();
  });

  test('another admin publishing first is named, and the typed rates are gone', async () => {
    const { user } = await openRates();
    await fill(user, 'Gold', '50000');
    await act(() =>
      asAdmin(() => publishRates({ version: 1, changes: { gold: 41000 } }), 'EV-S001'),
    );
    changeInOtherTab(() => undefined);
    expect(await screen.findByText(/Asad Mehdi/, { selector: '[role=status] *, p, span' })).toBeVisible();
    expect(await screen.findByText('41,000')).toBeVisible();
  });
});
