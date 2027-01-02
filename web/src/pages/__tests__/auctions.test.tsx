import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';

import { acceptPrice } from '@/api/auctions';
import {
  closeNow,
  jumpToNextDrop,
  letOtherCompanyWin,
  setApprovalExpired,
} from '@/api/dev/demoAuctions';

import { readDatabase } from '@/api/mock/database';

import { stopAuction } from '../../../test/admin';
import { openAs, people } from '../../../test/app';
import { setPaymentOverdue } from '../../../test/payments';
import { readSaved } from '../../../test/storage';

let mockNow = new Date('2027-01-02T06:32:46Z').getTime();
jest.mock('@/api/mock/clock', () => ({
  clockReady: Promise.resolve(),
  getServerTime: () => mockNow,
}));
jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));
jest.mock('@/api/auctions', () => {
  const actual = jest.requireActual<Record<string, unknown>>('@/api/auctions');
  return { ...actual, acceptPrice: jest.fn(actual.acceptPrice as never) };
});
const accept = jest.mocked(acceptPrice);

const lot = 'LOT-0012';
const address = `/recycler/auctions/${lot}`;
let isOnline = true;

beforeEach(() => {
  mockNow = new Date('2027-01-02T06:32:46Z').getTime();
  isOnline = true;
  jest.spyOn(navigator, 'onLine', 'get').mockImplementation(() => isOnline);
  accept.mockClear();
});
afterEach(() => jest.restoreAllMocks());

function setOnline(value: boolean) {
  isOnline = value;
  return act(async () => {
    window.dispatchEvent(new Event(value ? 'online' : 'offline'));
  });
}

async function openLot(email = people.approved) {
  const app = await openAs(email, address);
  await screen.findByText('Current price');
  return app;
}

const getAccept = () => screen.getByRole('button', { name: /^Accept PKR/ });

async function openDialog() {
  const app = await openLot();
  await app.user.click(getAccept());
  const dialog = within(screen.getByRole('dialog'));
  return { app, dialog };
}

describe('list', () => {
  test('shows each stage with its own columns', async () => {
    const { user, getAddress } = await openAs(people.approved);
    const table = await screen.findByRole('table', { name: 'auctions' });
    expect(screen.getByRole('tab', { name: 'Live (3)' })).toBeVisible();
    const row = within(table).getByRole('link', { name: 'Open LOT-0012' }).closest('tr')!;
    expect(row).toHaveTextContent('Smartphones509.2 kgPKR 88,0002:1412:30 pm');

    await user.click(screen.getByRole('tab', { name: 'Upcoming (3)' }));
    expect(await screen.findByText('Mon 4 Jan, 2:00 pm')).toBeVisible();
    await user.click(screen.getByRole('tab', { name: 'Closed (8)' }));
    expect(await screen.findAllByText('Bought by you')).toHaveLength(5);
    expect(screen.getAllByText('Another company')).toHaveLength(2);
    expect(screen.getByText('No sale')).toBeVisible();
    expect(screen.queryByText(/Indus/)).toBeNull();
    expect(getAddress()).toBe('/recycler/auctions?tab=closed');
  });

  test('an empty category can be cleared', async () => {
    const { user } = await openAs(people.approved);
    await user.selectOptions(await screen.findByLabelText('Category'), 'Tablets');
    expect(await screen.findByText('No live auctions for tablets')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Show all categories' }));
    expect(await screen.findByRole('link', { name: 'Open LOT-0012' })).toBeVisible();
    await user.type(screen.getByLabelText('Search'), '0013');
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Open LOT-0012' })).toBeNull());
    expect(screen.getByRole('link', { name: 'Open LOT-0013' })).toBeVisible();
  });

  test('shows an error and loads again', async () => {
    isOnline = false;
    const { user } = await openAs(people.approved);
    expect(await screen.findByText('This did not load')).toBeVisible();
    isOnline = true;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: 'Open LOT-0012' })).toBeVisible();
  });
});

describe('live page', () => {
  test('shows the price, the lot and its devices', async () => {
    const { user } = await openLot();
    expect(screen.getByText('50 smartphones, 9.2 kg')).toBeVisible();
    expect(screen.getByText('PKR 1,760 a device, PKR 9,565 a kg')).toBeVisible();
    expect(screen.getByText('Closes 12:30 pm, in 57 min')).toBeVisible();
    expect(screen.getByText(/^Next price PKR 86,000/)).toHaveTextContent('in 2:14');
    expect(screen.getByRole('row', { name: 'All devices 9 22 19 50' })).toBeVisible();
    expect(screen.getByRole('row', { name: 'Other models 1 3 4 8' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'View all 50 devices' }));
    const panel = within(screen.getByRole('dialog', { name: 'All 50 devices' }));
    expect(await panel.findAllByRole('row')).toHaveLength(51);
  });

  test('a wrong computer clock changes nothing', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(new Date('2030-06-01').getTime());
    await openLot();
    expect(getAccept()).toHaveTextContent('Accept PKR 88,000');
    expect(screen.getByText(/^Next price/)).toHaveTextContent('in 2:14');
  });

  test('announces a new price, and not the countdown', async () => {
    await openLot();
    const status = screen.getByText('Current price PKR 88,000');
    expect(status).toHaveAttribute('role', 'status');
    expect(screen.getByRole('timer')).toHaveAttribute('aria-live', 'off');
    await act(() => jumpToNextDrop(lot));
    await waitFor(() => expect(status).toHaveTextContent('Current price PKR 86,000'));
  });

  test('asks again at the exact drop', async () => {
    // Makes the sample first, so the drops are at the usual times.
    await readDatabase();
    mockNow = new Date('2027-01-02T06:34:59.700Z').getTime();
    await openLot();
    mockNow = new Date('2027-01-02T06:35:00Z').getTime();
    await waitFor(() => expect(getAccept()).toHaveTextContent('Accept PKR 86,000'));
  });

  test('asks again when the tab becomes active', async () => {
    await openLot();
    mockNow += 5 * 60 * 1000;
    fireEvent(document, new Event('visibilitychange'));
    await waitFor(() => expect(getAccept()).toHaveTextContent('Accept PKR 86,000'));
  });

  test('cannot accept while the connection is lost', async () => {
    const { user } = await openLot();
    await setOnline(false);
    expect(await screen.findByText('Connection lost.')).toBeVisible();
    expect(getAccept()).toHaveAttribute('aria-disabled', 'true');
    await user.click(getAccept());
    expect(screen.queryByRole('dialog')).toBeNull();
    mockNow += 5 * 60 * 1000;
    await setOnline(true);
    await waitFor(() => expect(getAccept()).toHaveTextContent('Accept PKR 86,000'));
    await waitFor(() => expect(screen.queryByText('Connection lost.')).toBeNull());
    expect(getAccept()).not.toHaveAttribute('aria-disabled', 'true');
  });

  test.each([
    ['pending', people.pending, undefined, /once your company is approved/],
    ['rejected', people.rejected, undefined, /replace the rejected documents/],
    ['expired', people.approved, () => setApprovalExpired('REC-0011', true), /approval has expired/],
    ['overdue', people.approved, () => setPaymentOverdue('REC-0011', true), /overdue payment/],
  ])('a company that is %s sees why it cannot accept', async (_name, email, prepare, text) => {
    await openLot(email);
    if (prepare) await act(prepare);
    await waitFor(() => expect(getAccept()).toHaveAccessibleDescription(text));
    expect(getAccept()).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('accepting', () => {
  test('wins the lot and opens its invoice', async () => {
    const { app, dialog } = await openDialog();
    expect(dialog.getByText('Chenab Metal Recovery')).toBeVisible();
    await app.user.dblClick(dialog.getByRole('button', { name: 'Accept PKR 88,000' }));
    const title = await screen.findByRole('heading', { name: 'You won this lot' });
    expect(accept).toHaveBeenCalledTimes(1);
    expect(title.parentElement).toHaveFocus();
    expect(screen.getByText('Mon 4 Jan, 5 pm')).toBeVisible();
    expect(readSaved().invoices.filter((invoice) => invoice.lot === lot)).toHaveLength(1);
    await app.user.click(screen.getByRole('link', { name: 'Upload transfer receipt' }));
    expect(await screen.findByRole('heading', { name: 'Invoice INV-0012' })).toBeVisible();
    expect(screen.getByRole('radio', { name: /Bank transfer/ })).toBeChecked();
  });

  test('a drop while confirming asks again with the new price', async () => {
    const { app, dialog } = await openDialog();
    await act(() => jumpToNextDrop(lot));
    expect(
      await dialog.findByRole('heading', { name: 'The price dropped to PKR 86,000' }),
    ).toBeVisible();
    expect(dialog.getByText('Price before')).toBeVisible();
    expect(dialog.getByText('PKR 88,000')).toBeVisible();
    expect(accept).not.toHaveBeenCalled();
    await app.user.click(dialog.getByRole('button', { name: 'Accept PKR 86,000' }));
    expect(await screen.findByRole('heading', { name: 'You won this lot' })).toBeVisible();
    expect(accept).toHaveBeenCalledWith('AUC-0012', 86000);
  });

  test('a drop that the page has not seen yet accepts nothing', async () => {
    const { app, dialog } = await openDialog();
    mockNow += 5 * 60 * 1000;
    await app.user.click(dialog.getByRole('button', { name: 'Accept PKR 88,000' }));
    expect(
      await dialog.findByRole('heading', { name: 'The price dropped to PKR 86,000' }),
    ).toBeVisible();
    expect(readSaved().invoices.some((invoice) => invoice.lot === lot)).toBe(false);
  });

  test('a lost answer can be sent again and buys the lot once', async () => {
    const { app, dialog } = await openDialog();
    const actual = jest.requireActual<{ acceptPrice: typeof acceptPrice }>('@/api/auctions');
    accept.mockResolvedValueOnce({ ok: false, error: 'network' });
    await app.user.click(dialog.getByRole('button', { name: 'Accept PKR 88,000' }));
    expect(await dialog.findByText(/You cannot buy this lot twice/)).toBeVisible();
    // This time the server sells it, but the answer is lost.
    accept.mockImplementationOnce(async (...input) => {
      await actual.acceptPrice(...input);
      return { ok: false, error: 'network' };
    });
    await app.user.click(dialog.getByRole('button', { name: 'Accept PKR 88,000' }));
    expect(await screen.findByRole('heading', { name: 'You won this lot' })).toBeVisible();
    expect(readSaved().purchases.filter((purchase) => purchase.lot === lot)).toHaveLength(1);
  });

  test('another company wins while the dialog is open', async () => {
    await openDialog();
    await act(() => letOtherCompanyWin(lot));
    expect(
      await screen.findByRole('heading', { name: 'Another company accepted first' }),
    ).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText(/You have not been charged and nothing is owed/)).toHaveTextContent(
      'LOT-0012 was accepted at PKR 88,000 at 11:32 am.',
    );
    expect(screen.queryByText(/Margalla|REC-/)).toBeNull();
  });

  test('closed without a sale, and stopped with the reason', async () => {
    const first = await openDialog();
    await act(() => stopAuction(lot, 'The lot weight needs checking.'));
    expect(await screen.findByText('Auction stopped')).toBeVisible();
    expect(screen.getByText('The lot weight needs checking.')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    await act(() => first.app.router.navigate('/recycler/auctions/LOT-0013'));
    await screen.findByText('Current price');
    await act(() => closeNow('LOT-0013'));
    expect(await screen.findByText(/^No company accepted a price before it closed/)).toBeVisible();
    await act(() => first.app.router.navigate('/recycler/auctions/LOT-9999'));
    expect(await screen.findByText('This lot was not found')).toBeVisible();
  });
});
