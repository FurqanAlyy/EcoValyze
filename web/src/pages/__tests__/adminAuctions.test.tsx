import { act, screen, waitFor, within } from '@testing-library/react';

import * as auctions from '@/api/adminAuctions';
import { acceptPrice } from '@/api/auctions';
import { updateDatabase } from '@/api/mock/database';
import { tokenStore } from '@/auth/tokenStore';

import { asAdmin, stopAuction } from '../../../test/admin';
import { openAs, people } from '../../../test/app';
import { readSaved } from '../../../test/storage';

const openedAt = new Date('2027-01-02T06:32:46Z').getTime();
let mockNow = openedAt;
jest.mock('@/api/mock/clock', () => ({
  clockReady: Promise.resolve(),
  getServerTime: () => mockNow,
}));
jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));
jest.mock('@/api/adminAuctions', () => {
  const actual = jest.requireActual<Record<string, unknown>>('@/api/adminAuctions');
  return { ...actual, getAdminAuctions: jest.fn(actual.getAdminAuctions as never) };
});

const live = '/admin/auctions/AUC-0012';
const reason = 'The lot weight needs checking';
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const dialog = async (name: string) => within(await screen.findByRole('dialog', { name }));
const find = (id: string) => readSaved().auctions.find((auction) => auction.id === id)!;
/** As the recycler, without changing who is logged in on the page. */
const accept = async () => {
  await updateDatabase(({ sessions }) => sessions.push({ token: 'r', accountId: 'recycler-11' }));
  const own = tokenStore.read();
  tokenStore.save('r');
  const answer = acceptPrice('AUC-0012', 88000);
  tokenStore.save(own!);
  expect(await answer).toMatchObject({ ok: true });
};
const openForm = async (query = '?lot=LOT-0018') => {
  const app = await openAs(people.admin, `/admin/auctions/new${query}`);
  await screen.findByText('Live preview');
  const fill = async (label: string, value: string) => {
    await app.user.clear(screen.getByLabelText(label));
    await app.user.type(screen.getByLabelText(label), value);
  };
  return { ...app, fill };
};

beforeEach(() => {
  mockNow = openedAt;
});

describe('list', () => {
  test('shows every state with its details, and keeps the tab in the address', async () => {
    const { user, getAddress } = await openAs(people.admin, '/admin/auctions');
    expect(await screen.findByText('3 live now, 3 scheduled')).toBeVisible();
    const row = screen.getByRole('link', { name: 'Open LOT-0012, live' }).closest('tr')!;
    expect(row).toHaveTextContent('PKR 88,000');
    expect(row).toHaveTextContent(/Next price in 2:1\d/);
    await user.click(screen.getByRole('tab', { name: 'Draft (1)' }));
    expect(getAddress()).toBe('/admin/auctions?tab=draft');
    await user.click(await screen.findByRole('link', { name: 'Open LOT-0010, draft' }));
    expect(await screen.findByRole('heading', { name: 'Draft, LOT-0010' })).toBeVisible();
  });

  test('says when it did not load, and tries again', async () => {
    jest.mocked(auctions.getAdminAuctions).mockResolvedValueOnce({ ok: false, error: 'network' });
    const { user } = await openAs(people.admin, '/admin/auctions');
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('3 live now, 3 scheduled')).toBeVisible();
  });
});

describe('create', () => {
  test('errors wait for the first submit, and then follow the corrections', async () => {
    const { user, fill } = await openForm('');
    await fill('Minimum price', '120000');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Fix the amounts or times to see the price line.')).toBeVisible();
    await user.click(button('Schedule auction'));
    expect(screen.getByText('Choose a lot.')).toBeVisible();
    expect(screen.getByLabelText('Lot')).toHaveFocus();
    expect(screen.getByText('The minimum must be below the starting price.')).toBeVisible();
    await fill('Minimum price', '70000');
    expect(screen.queryByText('The minimum must be below the starting price.')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('both warnings are repeated in the question, and do not stop it', async () => {
    const { user, fill, getAddress } = await openForm();
    expect(screen.getByText('Minimum is PKR 8,200 above the PKR 61,800 paid to customers.')).toBeVisible();
    await fill('Minimum price', '40000');
    await user.selectOptions(screen.getByLabelText('Every'), '30');
    const warnings = [/This is PKR 21,800 less than the PKR 61,800/, /The last price is PKR 96,000, and not/];
    warnings.forEach((text) => expect(screen.getByText(text)).toBeVisible());
    await user.click(button('Schedule auction'));
    const question = await dialog('Schedule this auction?');
    warnings.forEach((text) => expect(question.getByText(text)).toBeVisible());
    expect(question.getByText('PKR 40,000')).toBeVisible();
    await user.click(question.getByRole('button', { name: 'Schedule auction' }));
    expect(await screen.findByText('LOT-0018 is scheduled for Mon 4 Jan, 11:00 am.')).toBeVisible();
    expect(getAddress()).toBe('/admin/auctions/AUC-0018');
    expect(find('AUC-0018')).toMatchObject({ minimum: 40000, isDraft: false });
  });

  test('a draft is saved, opened again, scheduled, changed and cancelled', async () => {
    const { user, fill, router } = await openForm();
    await user.click(button('Save draft'));
    expect(await screen.findByText('LOT-0018 saved as a draft.')).toBeVisible();
    await user.click(screen.getByRole('link', { name: 'Go to auctions' }));
    await user.click(await screen.findByRole('link', { name: 'Open LOT-0018, draft' }));
    await screen.findByRole('heading', { name: 'Draft, LOT-0018' });
    await user.click(button('Schedule auction'));
    await user.click((await dialog('Schedule this auction?')).getByRole('button', { name: 'Schedule auction' }));
    await screen.findByText(/LOT-0018 is scheduled for/);
    await act(() => router.navigate('/admin/auctions'));
    await user.click(await screen.findByRole('link', { name: 'Open LOT-0018, scheduled' }));
    await screen.findByRole('heading', { name: 'Scheduled, LOT-0018' });
    await fill('Starting price', '90,000');
    await user.click(button('Save changes'));
    await user.click((await dialog('Save these changes?')).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(screen.getByText(/The auction of LOT-0018 is changed/)).toBeVisible());
    expect(find('AUC-0018')).toMatchObject({ startingPrice: 90000 });
    await act(() => router.navigate('/admin/auctions/AUC-0018', { state: null }));
    await user.click(await screen.findByRole('button', { name: 'Cancel auction' }));
    await user.click((await dialog('Cancel this auction?')).getByRole('button', { name: 'Cancel auction' }));
    expect(await screen.findByText('The auction of LOT-0018 is cancelled.')).toBeVisible();
  });

  test('a lot that cannot be auctioned is not offered', async () => {
    await openForm('?lot=LOT-0011');
    expect(screen.getByText(/LOT-0011 cannot be auctioned now/)).toBeVisible();
    expect(screen.queryByRole('option', { name: /LOT-0011/ })).toBeNull();
    expect(screen.getByLabelText('Lot')).toHaveValue('');
  });

  test('the form of an auction that starts becomes the live page', async () => {
    await openAs(people.admin, '/admin/auctions/AUC-0015');
    await screen.findByRole('heading', { name: 'Scheduled, LOT-0015' });
    mockNow = find('AUC-0015').startsAt + 1000;
    act(() => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(
      await screen.findByText('The auction has started, so nothing can be changed any more.'),
    ).toBeVisible();
    expect(button('Stop auction')).toBeVisible();
    expect(screen.queryByLabelText('Starting price')).toBeNull();
  });
});

describe('live', () => {
  test('shows the price, the minimum and the drops, newest first', async () => {
    await openAs(people.admin, live);
    expect(await screen.findByText(/live since 11:00 am/)).toBeVisible();
    expect(screen.getByText('6 of 15')).toBeVisible();
    expect(screen.getByText(/Next price PKR 86,000/)).toBeVisible();
    const rows = within(screen.getByRole('table', { name: 'Price drops so far' })).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('11:30 amPKR 88,000Current price');
    expect(rows.at(-1)).toHaveTextContent('11:00 amPKR 100,000Starting price');
  });

  test('stopping asks for a reason, then once more', async () => {
    const { user } = await openAs(people.admin, live);
    await user.click(await screen.findByRole('button', { name: 'Stop auction' }));
    const first = await dialog('Stop this auction?');
    await user.click(first.getByRole('button', { name: 'Continue' }));
    expect(first.getByText('Write a reason of at least 10 characters.')).toBeVisible();
    await user.type(first.getByLabelText('Reason, required'), reason);
    await user.click(first.getByRole('button', { name: 'Continue' }));
    const second = await dialog('Stop LOT-0012 now?');
    expect(second.getByText(reason)).toBeVisible();
    expect(find('AUC-0012').stopped).toBeUndefined();
    await user.click(second.getByRole('button', { name: 'Stop auction' }));
    expect(await screen.findByRole('heading', { name: 'LOT-0012 was not sold' })).toBeVisible();
    expect(screen.getByText(/Stopped by Hina Tariq. The lot is back in Bulk lots/)).toBeVisible();
    await user.click(screen.getByRole('link', { name: 'Create new auction' }));
    await waitFor(() => expect(screen.getByLabelText('Lot')).toHaveValue('LOT-0012'));
  });

  test('a recycler who accepts first wins, and the admin is told who', async () => {
    const { user } = await openAs(people.admin, live);
    await user.click(await screen.findByRole('button', { name: 'Stop auction' }));
    const first = await dialog('Stop this auction?');
    await user.type(first.getByLabelText('Reason, required'), reason);
    await user.click(first.getByRole('button', { name: 'Continue' }));
    const second = await dialog('Stop LOT-0012 now?');
    await act(accept);
    const stop = second.queryByRole('button', { name: 'Stop auction' });
    if (stop?.isConnected) await user.click(stop);
    expect(
      await screen.findByText(
        'Chenab Metal Recovery accepted PKR 88,000 first, so the auction was not stopped. The lot is sold.',
      ),
    ).toBeVisible();
    expect(find('AUC-0012').stopped).toBeUndefined();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('a recycler sees that it was stopped and why, without a refresh', async () => {
    await openAs(people.approved, '/recycler/auctions/LOT-0012');
    await screen.findByRole('button', { name: 'Accept PKR 88,000' });
    await act(() => stopAuction('LOT-0012', reason));
    expect(await screen.findByText(new RegExp(reason))).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Accept/ })).toBeNull();
    expect(document.body).not.toHaveTextContent('Hina');
  });

  test('two admins: the second one sees who stopped it', async () => {
    const { user } = await openAs(people.admin, live);
    await user.click(await screen.findByRole('button', { name: 'Stop auction' }));
    await act(() => asAdmin(() => auctions.stopAuction('AUC-0012', { reason }), 'EV-S001'));
    expect(await screen.findByText('This was already handled by Asad Mehdi.')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

test('a recycler cannot open these pages', async () => {
  const { getAddress } = await openAs(people.approved, live);
  await waitFor(() => expect(getAddress()).toBe('/recycler/auctions'));
});
