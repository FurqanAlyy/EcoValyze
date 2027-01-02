import { act, screen, waitFor, within } from '@testing-library/react';

import { acceptPrice } from '@/api/auctions';
import { makeOverdue } from '@/api/dev/demoPayments';
import { sendTransfer, startCardPayment } from '@/api/invoices';
import { updateDatabase } from '@/api/mock/database';
import { getPurchases } from '@/api/purchases';
import { tokenStore } from '@/auth/tokenStore';

import {
  cancelSale,
  decideTransfer,
  extendDeadline,
  releaseLot,
} from '../../../test/admin';
import { files, openApp, openAs, people } from '../../../test/app';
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
jest.mock('@/api/purchases', () => {
  const actual = jest.requireActual<Record<string, unknown>>('@/api/purchases');
  return { ...actual, getPurchases: jest.fn(actual.getPurchases as never) };
});
jest.mock('@/api/invoices', () => {
  const actual = jest.requireActual<Record<string, unknown>>('@/api/invoices');
  return {
    ...actual,
    sendTransfer: jest.fn(actual.sendTransfer as never),
    startCardPayment: jest.fn(actual.startCardPayment as never),
  };
});
const send = jest.mocked(sendTransfer);
const startCard = jest.mocked(startCardPayment);

const id = 'INV-0012';
const lot = 'LOT-0012';
const address = `/recycler/invoices/${id}`;
const providerTab = { location: { href: '' }, opener: {} as unknown, close: jest.fn() };
let isOnline = true;

beforeEach(async () => {
  mockNow = openedAt;
  isOnline = true;
  send.mockClear();
  startCard.mockClear();
  providerTab.location.href = '';
  jest.spyOn(window, 'open').mockReturnValue(providerTab as unknown as Window);
  jest.spyOn(navigator, 'onLine', 'get').mockImplementation(() => isOnline);
  await updateDatabase(({ sessions }) => sessions.push({ token: 's', accountId: 'recycler-11' }));
  tokenStore.save('s');
  await acceptPrice(lot, 88000);
  tokenStore.clear();
});
afterEach(() => jest.restoreAllMocks());

const findInvoice = () => readSaved().invoices.find((invoice) => invoice.id === id)!;
async function openInvoice(query = '') {
  const app = await openAs(people.approved, address + query);
  await screen.findByText('What this covers');
  return app;
}
type User = Awaited<ReturnType<typeof openInvoice>>['user'];

async function fillTransfer(user: User, reference = 'TRF-7730418') {
  await user.type(screen.getByLabelText('Transfer reference'), reference);
  await user.upload(screen.getByLabelText('Choose file, Receipt'), files.pdf('receipt.pdf'));
  await screen.findByText('receipt.pdf');
}
const clickSend = (user: User) =>
  user.click(screen.getByRole('button', { name: 'Send for verification' }));
const inDialog = () => within(screen.getByRole('dialog'));

describe('card', () => {
  async function openProvider() {
    const app = await openInvoice();
    await app.user.click(screen.getByRole('button', { name: 'Continue to secure page' }));
    await app.user.dblClick(inDialog().getByRole('button', { name: 'Open secure page' }));
    await screen.findByText('Finish on the secure payment page');
    return app;
  }

  test('opens the provider once, and returning proves nothing', async () => {
    const { router, unmount } = await openProvider();
    expect(startCard).toHaveBeenCalledTimes(1);
    expect(findInvoice().payments).toHaveLength(1);
    expect(providerTab.location.href).toMatch(/^\/sample-provider\//);
    expect(providerTab.opener).toBeNull();
    // As if someone opened the return address by hand, and after a refresh.
    await act(() => router.navigate(`${address}?returned=success&status=paid`));
    expect(screen.getByText('Finish on the secure payment page')).toBeVisible();
    unmount();
    openApp(`${address}?returned=success`);
    expect(await screen.findByText('Finish on the secure payment page')).toBeVisible();
    expect(screen.queryByText('Payment verified')).toBeNull();
  });

  test('the sample page has no card fields, and success waits for the server', async () => {
    const { unmount } = await openProvider();
    unmount();
    const provider = openApp(providerTab.location.href);
    await screen.findByRole('button', { name: 'Success' });
    expect(screen.getByRole('heading', { name: 'Sample payment provider' })).toBeVisible();
    expect(screen.queryAllByRole('textbox')).toEqual([]);
    await provider.user.click(screen.getByRole('button', { name: 'Success' }));
    await provider.user.click(await screen.findByRole('link', { name: 'Return to EcoValyze' }));
    expect(await screen.findByText('Waiting for the payment provider')).toBeVisible();
    expect(screen.getByText(/Bank transfer is locked/)).toBeVisible();
    expect(screen.queryByText('Payment verified')).toBeNull();
    mockNow += 4000;
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await screen.findByText('Payment verified')).toBeVisible();
    expect(screen.getByText('LOT-0012 is released. You can collect it from the Lahore warehouse.')).toBeVisible();
    expect(screen.getByRole('link', { name: /^Download receipt/ })).toBeVisible();
  });

  test('a declined card can be tried again', async () => {
    const { unmount } = await openProvider();
    unmount();
    const { user } = openApp(providerTab.location.href);
    await user.click(await screen.findByRole('button', { name: 'Declined' }));
    await user.click(await screen.findByRole('link', { name: 'Return to EcoValyze' }));
    expect(await screen.findByText('The card payment did not go through')).toBeVisible();
    expect(screen.getByText('Declined by the card’s bank')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Try card again' }));
    await user.click(inDialog().getByRole('button', { name: 'Open secure page' }));
    expect(await screen.findByText('Finish on the secure payment page')).toBeVisible();
    expect(findInvoice().payments).toHaveLength(2);
  });

  test('can change to a bank transfer', async () => {
    const { user } = await openProvider();
    await user.click(screen.getByRole('button', { name: 'Pay by bank transfer' }));
    expect(await screen.findByText('1. Transfer PKR 88,000')).toBeVisible();
    expect(findInvoice().payments[0]?.status).toBe('replaced');
  });

  test('a lost answer keeps the question open, and trying again starts one payment', async () => {
    const { user } = await openInvoice();
    const actual = jest.requireActual<{ startCardPayment: typeof startCardPayment }>(
      '@/api/invoices',
    );
    startCard.mockResolvedValueOnce({ ok: false, error: 'network' });
    await user.click(screen.getByRole('button', { name: 'Continue to secure page' }));
    await user.click(inDialog().getByRole('button', { name: 'Open secure page' }));
    expect(await screen.findByText(/You cannot pay twice/)).toBeVisible();
    expect(providerTab.close).toHaveBeenCalled();
    startCard.mockImplementationOnce((...input) => actual.startCardPayment(...input));
    await user.click(inDialog().getByRole('button', { name: 'Open secure page' }));
    await screen.findByText('Finish on the secure payment page');
    expect(startCard.mock.calls[0]).toEqual(startCard.mock.calls[1]);
    expect(findInvoice().payments).toHaveLength(1);
  });
});

describe('bank transfer', () => {
  test('needs a reference and a receipt, and shows errors after the first try', async () => {
    const { user } = await openInvoice('?pay=bank');
    expect(screen.queryByRole('alert')).toBeNull();
    await clickSend(user);
    expect(screen.getByText('Enter the reference from your bank receipt.')).toBeVisible();
    expect(screen.getByText('Choose the receipt of the transfer.')).toBeVisible();
    expect(screen.getByLabelText('Transfer reference')).toHaveFocus();
    await user.upload(screen.getByLabelText('Choose file, Receipt'), files.fake());
    expect(await screen.findByText(/not a real PDF/)).toBeVisible();
    await fillTransfer(user);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  test('is sent once with a double click, and is still awaiting after a refresh', async () => {
    const { user, unmount } = await openInvoice('?pay=bank');
    await fillTransfer(user);
    await clickSend(user);
    expect(inDialog().getByText('TRF-7730418')).toBeVisible();
    await user.dblClick(inDialog().getByRole('button', { name: 'Send for verification' }));
    expect(await screen.findByText('We are checking your transfer')).toBeVisible();
    expect(send).toHaveBeenCalledTimes(1);
    unmount();
    openApp(address);
    expect(await screen.findByText('We are checking your transfer')).toBeVisible();
    expect(screen.getByText(/Card payment is locked/)).toBeVisible();
    expect(screen.queryByRole('radio')).toBeNull();
    await act(() => decideTransfer(id));
    expect(await screen.findByText('Payment verified')).toBeVisible();
  });

  test('a lost answer is sent again as the same payment', async () => {
    const { user } = await openInvoice('?pay=bank');
    const actual = jest.requireActual<{ sendTransfer: typeof sendTransfer }>('@/api/invoices');
    await fillTransfer(user);
    await clickSend(user);
    send.mockResolvedValueOnce({ ok: false, error: 'network' });
    await user.click(inDialog().getByRole('button', { name: 'Send for verification' }));
    expect(await screen.findByText(/You cannot pay twice/)).toBeVisible();
    send.mockImplementationOnce((...input) => actual.sendTransfer(...input));
    await user.click(inDialog().getByRole('button', { name: 'Send for verification' }));
    expect(await screen.findByText('We are checking your transfer')).toBeVisible();
    expect(send.mock.calls[0]).toEqual(send.mock.calls[1]);
    expect(findInvoice().payments).toHaveLength(1);
  });

  test('a used reference is shown below the field', async () => {
    const { user } = await openInvoice('?pay=bank');
    await fillTransfer(user, 'trf 772233');
    await clickSend(user);
    await user.click(inDialog().getByRole('button', { name: 'Send for verification' }));
    expect(await screen.findByText(/This reference was already used/)).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Transfer reference')).toHaveFocus();
    expect(screen.getByText('receipt.pdf')).toBeVisible();
  });

  test('not accepted shows the reason of the admin and can be sent again', async () => {
    const { user } = await openInvoice('?pay=bank');
    await fillTransfer(user);
    await clickSend(user);
    await user.click(inDialog().getByRole('button', { name: 'Send for verification' }));
    await screen.findByText('We are checking your transfer');
    await act(() => decideTransfer(id, 'The receipt is for another amount.'));
    expect(await screen.findByText('We could not accept this transfer')).toBeVisible();
    expect(screen.getByText('The receipt is for another amount.')).toBeVisible();
    expect(screen.getByText('Transfer not accepted')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Send a transfer' }));
    expect(screen.getByLabelText('Transfer reference')).toHaveValue('');
  });
});

describe('deadline', () => {
  test('counts with the time of the server, and becomes overdue, extended and cancelled', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(new Date('2030-06-01').getTime());
    await openInvoice();
    expect(screen.getByText('Pay by Mon 4 Jan, 5 pm')).toBeVisible();
    expect(screen.getByText('2 days 5 hours left')).toBeVisible();
    await act(() => makeOverdue(id));
    expect(await screen.findByText(/^Payment was due Sat 2 Jan/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Continue to secure page' })).toBeEnabled();
    await act(() => extendDeadline(id));
    expect(await screen.findByText('Deadline extended')).toBeVisible();
    expect(screen.getByText('Your first deadline was Sat 2 Jan, 11:32 am')).toBeVisible();
    await act(() => makeOverdue(id));
    await screen.findByText(/^Payment was due/);
    await act(() => cancelSale(id));
    expect(await screen.findByText('You no longer have this lot')).toBeVisible();
    expect(screen.queryByRole('button', { name: /pay|secure/i })).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  test('without a connection nothing can be paid', async () => {
    await openInvoice();
    isOnline = false;
    await act(async () => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByText('Connection lost.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Continue to secure page' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });
});

test('another company sees "not found", the same as for an unknown invoice', async () => {
  const { router } = await openAs(people.otherApproved, address);
  expect(await screen.findByText('This invoice was not found')).toBeVisible();
  expect(screen.queryByText(/88,000|Chenab/)).toBeNull();
  await act(() => router.navigate('/recycler/invoices/INV-9999'));
  expect(await screen.findByText('This invoice was not found')).toBeVisible();
  await act(() => router.navigate('/recycler/print/LOT-0012/invoice'));
  expect(await screen.findByText('This document was not found')).toBeVisible();
});

describe('purchases', () => {
  const openLot = async (number: string) => {
    const app = await openAs(people.approved, `/recycler/purchases?open=LOT-${number}`);
    const panel = within(await screen.findByRole('complementary', { name: `LOT-${number}` }));
    await panel.findByText('Custody');
    return { ...app, panel };
  };

  test('lists the lots, filters them and opens the invoice', async () => {
    const { user, getAddress } = await openAs(people.approved, '/recycler/purchases');
    expect(await screen.findByText('6 lots, 1 payment due')).toBeVisible();
    // A list without tabs must not ask again and again.
    const calls = jest.mocked(getPurchases).mock.calls.length;
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(getPurchases).toHaveBeenCalledTimes(calls);
    const row = screen.getByRole('button', { name: 'Open LOT-0012' }).closest('tr')!;
    expect(row).toHaveTextContent('Smartphones509.2 kgPKR 88,000Payment dueAfter payment2 Jan');
    await user.selectOptions(screen.getByLabelText('Handover'), 'Recycled');
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(4));
    await user.selectOptions(screen.getByLabelText('Payment'), 'Overdue');
    expect(
      await screen.findByText(
        'No purchases match. Clear the search or choose another filter.',
      ),
    ).toBeVisible();
    expect(getAddress()).toBe('/recycler/purchases?handover=recycled&payment=overdue');
    await user.click(screen.getByRole('link', { name: 'Pay PKR 88,000' }));
    expect(getAddress()).toBe(address);
  });

  test('a record shows custody, devices and only the downloads that exist', async () => {
    const { user, panel } = await openLot('0012');
    expect(panel.getByRole('link', { name: 'Pay PKR 88,000' })).toBeVisible();
    expect(panel.getAllByRole('link', { name: /^Download/ })).toHaveLength(1);
    expect(panel.getByText('After handover')).toBeVisible();
    expect(panel.queryByLabelText(/Upload disposal/)).toBeNull();
    expect(panel.getAllByRole('row')).toHaveLength(5);
    await user.click(panel.getByRole('button', { name: 'Show all 50' }));
    expect(panel.getAllByRole('row')).toHaveLength(51);
  });

  test('a collected lot takes a real document and becomes recycled', async () => {
    const { user, panel, unmount } = await openLot('0008');
    const getInput = () => panel.getByLabelText(/, Disposal document$/);
    await user.upload(getInput(), files.word());
    expect(await panel.findByText(/\.docx files are not accepted/)).toBeVisible();
    await user.upload(getInput(), files.fake());
    expect(await panel.findByText(/not a real PDF/)).toBeVisible();
    await user.upload(getInput(), files.pdf('disposal.pdf'));
    expect(await panel.findByText('Uploaded')).toBeVisible();
    expect(await panel.findByText('Disposal document received')).toBeVisible();
    expect(panel.queryByText(/certif/i)).toBeNull();
    unmount();
    openApp('/recycler/purchases?open=LOT-0008');
    expect(await screen.findByText('disposal.pdf, sent by your company')).toBeVisible();
    expect(screen.queryByLabelText(/, Disposal document$/)).toBeNull();
  });

  test('printable pages are marked as samples and appear when they exist', async () => {
    const print = jest.fn();
    Object.assign(window, { print });
    const { user, router } = await openAs(people.approved, '/recycler/print/LOT-0006/invoice');
    expect(await screen.findByRole('heading', { name: 'Invoice INV-0006' })).toBeVisible();
    expect(screen.getByText('Sample')).toBeVisible();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(document.title).toBe('Sample invoice INV-0006');
    await user.click(screen.getByRole('button', { name: 'Print or save as PDF' }));
    expect(print).toHaveBeenCalled();
    await act(() => router.navigate('/recycler/print/LOT-0006/handover'));
    expect(await screen.findByText('Junaid Akhtar')).toBeVisible();
    await act(() => router.navigate('/recycler/print/LOT-0012/receipt'));
    expect(await screen.findByText('This document does not exist yet')).toBeVisible();
  });

  test('the record follows the handover while it is open', async () => {
    const { panel } = await openLot('0009');
    expect(panel.getByText('At the Lahore warehouse')).toBeVisible();
    await act(() => releaseLot('INV-0009'));
    expect(await panel.findByLabelText(/^Upload disposal document/)).toBeInTheDocument();
  });
});
